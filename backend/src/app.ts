import { Hono } from "hono"
import { jwt, sign } from "hono/jwt"
import { cors } from "hono/cors"
import { HTTPException } from "hono/http-exception"

import { zValidator } from "@hono/zod-validator"
import { z } from "zod"
import bcrypt from "bcryptjs"

import { prisma } from "./db/prisma.js"
import {
    getAdminConfig,
    getVotingConfig,
    setVotingConfig
} from "./config.js"
import {
    HttpError,
    VotingInactiveError,
    InvalidTeamsCountError,
    StudentNotFoundError,
    VoteAuthError,
    AlreadyVotedError,
    VoteTeamNotFoundError,
    AdminAuthError,
    ServerConfigError
} from "./voting_errors.js"

const app = new Hono()

app.use("/*", cors({
    origin: (origin) => {
        if (!origin) return "https://school550-voting.ru"
        if (origin === "https://school550-voting.ru" || /^https:\/\/[a-zA-Z0-9-]+\.school550-voting\.ru$/.test(origin)) return origin
        return null
    },
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Accept", "Authorization"]
}))

app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message, code: err.code }, err.status)
    if (err instanceof HTTPException) return err.getResponse()
    console.error("Unhandled error", err)
    return c.json( { error: "Internal server error", code: "INTERNAL_ERROR" }, 500 )
})

//==========================================
//API ДЛЯ ПРОСТОГО ЛЮДА (Voting, results)
//==========================================

const VoteRequestSchema = z.object({
    studentId: z.number().int(),
    password: z.string().min(1, "Password is required"),
    teamIds: z
        .array(z.number().int())
        .min(1, "At least one team must be selected")
        .refine((ids) => new Set(ids).size === ids.length, { message: "Duplicate team IDs are not allowed" })
})

app.get("/config", (c) => {
    const votingConfig = getVotingConfig()
    return c.json(votingConfig)
})

app.get("/students", async (c) => {
    const students = await prisma.student.findMany({
        where: {
            is_shown: true,
            is_voted: false
        },
        select: {
            studentId: true,
            primaryName: true,
            secondaryName: true,
            familyName: true,
            studentClass: true
        }
    })
    return c.json(students)
})

app.get("/teams", async (c) => {
    const teams = await prisma.team.findMany({
        where: { is_shown: true },
        select: {
            teamId: true,
            teamName: true,
            teamClass: true,
            votesCount: true
        }
    })
    return c.json(teams)
})

app.post("/vote",
    zValidator("json", VoteRequestSchema, (result, c) => {
        if (!result.success) {
            return c.json(
                {
                    error: "Validation failed",
                    code: "VALIDATION_FAILED",
                    details: z.flattenError(result.error).fieldErrors
                }, 400
            )
        }
    }),
    async (c) => {
        const votingConfig = getVotingConfig()
        if (!votingConfig.isActive) throw new VotingInactiveError()

        const { studentId, password, teamIds } = c.req.valid("json")
        if (teamIds.length !== votingConfig.requiredTeamsCount) throw new InvalidTeamsCountError()

        const forwardedFor = c.req.header("x-forwarded-for")
        const ipAddress = forwardedFor ? forwardedFor.split(",")[0].trim() : (c.req.header("x-real-ip") || "unknown")

        await prisma.$transaction(async (tx) => {
            const student = await tx.student.findUnique({ where: { studentId } })
            if (!student) throw new StudentNotFoundError()
            if (student.password !== password) throw new VoteAuthError()
            if (student.is_voted) throw new AlreadyVotedError()

            const studentUpdate = await tx.student.updateMany({
                where: { studentId, is_voted: false },
                data: { is_voted: true }
            })
            if (studentUpdate.count !== 1) throw new AlreadyVotedError()

            const teams = await tx.team.findMany({
                where: {
                    teamId: { in: teamIds },
                    is_shown: true
                },
                select: { teamId: true }
            })
            if (teams.length !== teamIds.length) throw new VoteTeamNotFoundError()

            await tx.team.updateMany({
                where: { teamId: { in: teamIds } },
                data: { votesCount: { increment: 1 } }
            })

            await tx.log.create({
                data: {
                    votedStudentId: studentId,
                    chosenTeams: { connect: teamIds.map((id) => ({ teamId: id })) },
                    ipAddress
                }
            })
        })

        return c.json({ message: "Vote processed successfully" }, 200)
    }
)

//==========================================
//API ДЛЯ ШЕДЕВРО-БАЯР И ГОСПОД (Admin).
//==========================================

const AdminLoginSchema = z.object({
    password: z.string().min(1, "Password is required")
})

const AdminTeamsParamsSchema = z.object({
    action: z.enum(["show", "hide"]),
    target: z.enum(["all", "phase1", "phase2"])
})

const AdminLogsQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(500).default(50),
    offset: z.coerce.number().int().min(0).default(0)
})

const AdminVotingParamSchema = z.object({
    action: z.enum(["enable", "disable"])
})

app.post("/admin/login",
    zValidator("json", AdminLoginSchema, (result, c) => {
        if (!result.success) {
            return c.json(
                {
                    error: "Validation failed",
                    code: "VALIDATION_FAILED",
                    details: z.flattenError(result.error).fieldErrors
                }, 400
            )
        }
    }),
    async (c) => {
        const { password } = c.req.valid("json")
        const expectedHash = process.env.ADMIN_PASSWORD_HASH
        const jwtSecret = process.env.JWT_SECRET
        if (!expectedHash || !jwtSecret) throw new ServerConfigError()
        if (!(await bcrypt.compare(password, expectedHash))) throw new AdminAuthError()

        const adminConfig = getAdminConfig()
        const session = {
            name: "school550_admin_session",
            exp: Math.floor(Date.now() / 1000) + adminConfig.session.lifetimeSec
        }

        const token = await sign(session, jwtSecret)

        return c.json({ token })
    }
)

const jwtSecret = process.env.JWT_SECRET
if (jwtSecret) {
    app.use("/admin/*", jwt({ secret: jwtSecret, alg: "HS256" }))
} else {
    app.use("/admin/*", () => {
        throw new ServerConfigError()
    })
}

app.get("/admin/logs",
    zValidator("query", AdminLogsQuerySchema, (result, c) => {
        if (!result.success) {
            return c.json(
                {
                    error: "Validation failed",
                    code: "VALIDATION_FAILED",
                    details: z.flattenError(result.error).fieldErrors
                }, 400
            )
        }
    }),
    async (c) => {
        const { limit, offset } = c.req.valid("query")

        const [items, total] = await Promise.all([
            prisma.log.findMany({
                take: limit,
                skip: offset,
                orderBy: { createdAt: "desc" },
                include: {
                    chosenTeams: {
                        select: { teamId: true, teamName: true }
                    }
                }
            }),
            prisma.log.count()
        ])

        return c.json({items, pagination: { limit, offset, total }})
    }
)

app.post("/admin/voting/:action",
    zValidator("param", AdminVotingParamSchema, (result, c) => {
        if (!result.success) {
            return c.json(
                {
                    error: "Validation failed",
                    code: "VALIDATION_FAILED",
                    details: z.flattenError(result.error).fieldErrors
                }, 400
            )
        }
    }),
    (c) => {
        const { action } = c.req.valid("param")
        const updated = setVotingConfig({ isActive: action === "enable" })
        return c.json({ ok: true, isActive: updated.isActive })
    }
)

app.post("/admin/team/:action/:target",
    zValidator("param", AdminTeamsParamsSchema, (result, c) => {
        if (!result.success) {
            return c.json(
                {
                    error: "Validation failed",
                    code: "VALIDATION_FAILED",
                    details: z.flattenError(result.error).fieldErrors
                }, 400
            )
        }
    }),
    async (c) => {
        const { action, target } = c.req.valid("param")
        const isShown = action === "show"

        let updated: { count: number }

        if (target === "all") {
            updated = await prisma.team.updateMany({
                data: { is_shown: isShown }
            })
        } else {
            const votingConfig = getVotingConfig()
            const configKey = target === "phase1" ? "phase1_teams_ids" : "phase2_teams_ids"
            const teamIdsRaw = votingConfig.teams[configKey]

            updated = await prisma.team.updateMany({
                where: { teamId: { in: teamIdsRaw }},
                data: { is_shown: isShown }
            })
        }

        return c.json({ok: true, action, target, updatedCount: updated.count})
    }
)

export default app