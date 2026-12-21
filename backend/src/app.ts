import { Hono } from "hono"
import { jwt, sign } from "hono/jwt"
import { cors } from "hono/cors"

import { zValidator } from "@hono/zod-validator"
import { z } from "zod"
import bcrypt from "bcryptjs"

import { prisma } from "./db/prisma.js"
import { getAdminConfig, getVotingConfig } from "./config.js"

class VoteConflictError extends Error {}
class VoteAuthError extends Error {}
class VoteTeamNotFoundError extends Error {}

const app = new Hono()

//CORS для домена, поддоменов
app.use("/*", cors({
    origin: (origin) => {
        if (!origin) return "https://school550-voting.ru"
        if (origin === "https://school550-voting.ru" ||/^https:\/\/[a-zA-Z0-9-]+\.school550-voting\.ru$/.test(origin)) return origin
        return null
    },
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Accept", "Authorization"]
}))

//==========================================
//API ДЛЯ ПРОСТОГО ЛЮДА (Voting, results).
//==========================================

const VoteRequestSchema = z.object({
    studentId: z.number().int(),
    password: z.string().min(1, "Password is required"),
    teamIds: z
        .array(z.number().int())
        .min(1, "At least one team must be selected")
        .refine((ids) => new Set(ids).size === ids.length, { message: "Duplicate team IDs are not allowed" })
})

app.get("/config", async (c) => {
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
                    details: z.flattenError(result.error).fieldErrors
                },
                400
            )
        }
    }),
    async (c) => {
        const votingConfig = getVotingConfig()
        if (!votingConfig.isActive) return c.json({ error: "Voting is currently inactive" }, 403)

        const { studentId, password, teamIds } = c.req.valid("json")

        if (teamIds.length !== votingConfig.requiredTeamsCount) {
            return c.json({ error: "Invalid number of teams selected" }, 400)
        }

        try {
            const forwardedFor = c.req.header("x-forwarded-for")
            const ipAddress = forwardedFor ? forwardedFor.split(",")[0].trim() : (c.req.header("x-real-ip") || "unknown")
            
            await prisma.$transaction(async (tx) => {
                const student = await tx.student.findUnique({ where: { studentId } })
                if (!student) throw new VoteConflictError("Student not found")
                if (student.password !== password) throw new VoteAuthError("Invalid password")
                if (student.is_voted) throw new VoteConflictError("Student has already voted")

                const studentUpdate = await tx.student.updateMany({
                    where: {
                        studentId,
                        is_voted: false
                    },
                    data: { is_voted: true }
                })
                if (studentUpdate.count !== 1) throw new VoteConflictError("Student has already voted")

                const teams = await tx.team.findMany({
                    where: { 
                        teamId: { in: teamIds },
                        is_shown: true 
                    },
                    select: { teamId: true }
                })
                if (teams.length !== teamIds.length) throw new VoteTeamNotFoundError("One or more teams not found")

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

        } catch (error: unknown) {
            if (error instanceof VoteAuthError) return c.json({ error: "Invalid password" }, 401)
            if (error instanceof VoteConflictError) {
                if (error.message === "Student not found") return c.json({ error: "Student not found" }, 404)
                return c.json({ error: "Student has already voted" }, 409)
            }
            if (error instanceof VoteTeamNotFoundError) return c.json({ error: "One or more teams not found" }, 404)
            console.error("Failed to process vote", error)
            return c.json({ error: "Failed to process vote" }, 500)
        }
    }
)


//==========================================
//API ДЛЯ БАЯР И ГОСПОД (Admin).
//==========================================

const AdminLoginSchema = z.object({
    password: z.string().min(1, "Password is required")
})

const AdminTeamsParamsSchema = z.object({
    action: z.enum(["show", "hide"]),
    target: z.enum(["all", "phase1", "phase2"])
})

app.post("/admin/login",
    zValidator("json", AdminLoginSchema, (result, c) => {
        if (!result.success) return c.json({
            error: "Password is required",
            details: z.flattenError(result.error).fieldErrors
        }, 400)
    }),
    async (c) => {
        const { password } = c.req.valid("json")
        const expectedHash = process.env.ADMIN_PASSWORD_HASH
        const jwtSecret = process.env.JWT_SECRET

        if (!expectedHash || !jwtSecret) return c.json({ error: "Server configuration error" }, 500)
        if (!password || !(await bcrypt.compare(password, expectedHash))) return c.json({ error: "Invalid admin password" }, 401)
        
        // JWT токен на 24 часа
        const adminConfig = getAdminConfig()
        const session = {
            name: "school550_admin_session",
            exp: Math.floor(Date.now() / 1000) +  adminConfig.session.lifetimeSec
        }

        const token = await sign(session, jwtSecret)

        return c.json({ token })
    }
)

//Аутентификация для всех API от админки
app.use("/admin/*", async (c, next) => {
    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret) return c.json({ error: "Server configuration error" }, 500)
    
    const jwtMiddleware = jwt({ secret: jwtSecret, alg: "HS256" })
    return jwtMiddleware(c, next)
})

app.get("/admin/logs", async (c) => {
    const logs = await prisma.log.findMany()
    return c.json(logs)
})

app.post( "/admin/team/:action/:target",
    zValidator("param", AdminTeamsParamsSchema),
    async (c) => {
        const { action, target } = c.req.valid("param")

        if(target.includes("phase")) {
            const votingConfig = getVotingConfig()
            const configKey = `${target}_teams_ids` as keyof typeof votingConfig.teams
            prisma.team.updateMany({
                where: { teamId: {in: votingConfig.teams[configKey].map(Number)}},
                data: { is_shown: action === "show" }
            })
        } else {
            prisma.team.updateMany({data: { is_shown: action === "show" }})
        }
    }
)


export default app