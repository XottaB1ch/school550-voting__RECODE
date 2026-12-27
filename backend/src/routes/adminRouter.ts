import { Hono } from "hono"
import { HTTPException } from "hono/http-exception"
import type { HttpBindings } from "@hono/node-server"
import { sign, verify } from "hono/jwt"
import { zValidator } from "@hono/zod-validator"
import { z } from "zod"
import bcrypt from "bcryptjs"

import { prisma } from "../db/prisma.ts"

import { adminBanners } from "./banners.ts"

import {
    defaults,
    resultsSchema,
    settingsSchema,
    getResultsConfig,
    saveResults,
    manualSchema
} from "../utils/settings.ts"
import { publish } from "../utils/events.ts"
import { sameClass } from "../utils/classMatch.ts"
import { getAdminConfig, setAdminConfig, getVotingConfig, setVotingConfig } from "../utils/config.ts"
import { validationHook } from "../utils/validation.ts"
import { AdminAuthError, ServerConfigError } from "../utils/votingErrors.ts"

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

const AdminConfirmSchema = z.object({ confirm: z.literal(true) })

const AdminOwnClassSchema = z.object({ allowOwnClass: z.boolean() })

const AdminCancelVoteSchema = z.object({ logId: z.int().positive() })

const router = new Hono<{ Bindings: HttpBindings }>()

const authRouter = router
    .post("/login", zValidator("json", AdminLoginSchema, validationHook), async (c) => {
        const { password } = c.req.valid("json")
        const expectedHash = process.env.ADMIN_PASSWORD_HASH
        const jwtSecret = process.env.JWT_SECRET
        if (!expectedHash || !jwtSecret) throw new ServerConfigError()

        if (!(await bcrypt.compare(password, expectedHash))) throw new AdminAuthError()

        const adminConfig = getAdminConfig()
        const session = {
            name: adminConfig.session.name,
            exp: Math.floor(Date.now() / 1000) + adminConfig.session.lifetimeSec
        }

        const token = await sign(session, jwtSecret)
        return c.json({ token, expiresAt: session.exp * 1000 })
    })

    .use("/*", async (c, next) => {
        const jwtSecret = process.env.JWT_SECRET
        if (!jwtSecret) throw new ServerConfigError()
        const authorization = c.req.header("Authorization")
        const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
        if (!token) throw new HTTPException(401, { message: "Unauthorized" })

        try {
            await verify(token, jwtSecret, "HS256")
        } catch {
            throw new HTTPException(401, { message: "Unauthorized" })
        }

        c.header("Cache-Control", "no-store")
        await next()
    })

export const adminRouter = authRouter
    .route("/banners", adminBanners)
    .get("/config", (c) =>
        c.json({ admin: getAdminConfig(), voting: getVotingConfig(), results: getResultsConfig(), defaults })
    )
    .post("/config", zValidator("json", settingsSchema, validationHook), async (c) => {
        const { admin, voting } = c.req.valid("json")
        const ids = [...new Set([...voting.teams.phase1_teams_ids, ...voting.teams.phase2_teams_ids])]
        const found = await prisma.team.count({ where: { teamId: { in: ids } } })
        if (found !== ids.length || voting.requiredTeamsCount > found) {
            throw new HTTPException(400, { message: "Проверьте ID команд и количество номеров" })
        }
        setAdminConfig(admin)
        setVotingConfig(voting)
        publish("settings")
        return c.json({ ok: true })
    })
    .post("/results", zValidator("json", resultsSchema, validationHook), (c) => {
        saveResults(c.req.valid("json"))
        publish("results")
        return c.json({ ok: true })
    })
    .get("/overview", async (c) => {
        const [total, voted, teams] = await prisma.$transaction([
            prisma.student.count({ where: { is_shown: true } }),
            prisma.student.count({ where: { is_shown: true, is_voted: true } }),
            prisma.team.findMany({ orderBy: { teamId: "asc" } })
        ])
        return c.json({ total, voted, teams })
    })
    .post("/own-class", zValidator("json", AdminOwnClassSchema, validationHook), (c) => {
        setVotingConfig(c.req.valid("json"))
        publish("settings")
        return c.json({ ok: true })
    })
    .post("/manual", zValidator("json", manualSchema, validationHook), async (c) => {
        const { studentId, teamIds, author } = c.req.valid("json")
        const config = getVotingConfig()
        if (teamIds.length > config.requiredTeamsCount) {
            throw new HTTPException(400, { message: "Слишком много команд" })
        }
        const ipAddress = c.env.incoming.socket.remoteAddress || "unknown"
        await prisma.$transaction(async (tx) => {
            if (studentId) {
                if (config.allowOwnClass === false) {
                    const voter = await tx.student.findUnique({ where: { studentId }, select: { studentClass: true } })
                    const selected = await tx.team.findMany({
                        where: { teamId: { in: teamIds } },
                        select: { teamClass: true }
                    })
                    if (voter && selected.some((t) => sameClass(voter.studentClass, t.teamClass))) {
                        throw new HTTPException(409, { message: "Нельзя голосовать за свой класс" })
                    }
                }
                const student = await tx.student.updateMany({
                    where: { studentId, is_voted: false, is_shown: true },
                    data: { is_voted: true }
                })
                if (!student.count) throw new HTTPException(409, { message: "Ученик уже проголосовал или недоступен" })
            }
            const teams = await tx.team.updateMany({
                where: { teamId: { in: teamIds }, is_shown: true },
                data: { votesCount: { increment: 1 } }
            })
            if (teams.count !== teamIds.length) throw new HTTPException(409, { message: "Список команд изменился" })
            await tx.log.create({
                data: {
                    ipAddress,
                    votedStudentId: studentId ?? null,
                    manualVoterName: author ?? null,
                    viaAdmin: true,
                    chosenTeams: { connect: teamIds.map((teamId) => ({ teamId })) }
                }
            })
        })
        publish("votes")
        return c.json({ ok: true })
    })
    .post("/votes/reset", zValidator("json", AdminConfirmSchema, validationHook), async (c) => {
        await prisma.$transaction([
            prisma.student.updateMany({ data: { is_voted: false } }),
            prisma.team.updateMany({ data: { votesCount: 0 } }),
            prisma.log.updateMany({ where: { cancelledAt: null }, data: { cancelledAt: new Date() } })
        ])
        publish("votes")
        return c.json({ ok: true })
    })
    .post("/logs/cancel", zValidator("json", AdminCancelVoteSchema, validationHook), async (c) => {
        const { logId } = c.req.valid("json")
        await prisma.$transaction(async (tx) => {
            const claimed = await tx.log.updateMany({
                where: { logId, cancelledAt: null },
                data: { cancelledAt: new Date() }
            })
            if (!claimed.count) throw new HTTPException(409, { message: "Голос уже отменён или запись удалена" })
            const log = await tx.log.findUniqueOrThrow({
                where: { logId },
                select: { votedStudentId: true, chosenTeams: { select: { teamId: true } } }
            })
            if (log.votedStudentId !== null) {
                const student = await tx.student.updateMany({
                    where: { studentId: log.votedStudentId, is_voted: true },
                    data: { is_voted: false }
                })
                if (!student.count) throw new HTTPException(409, { message: "Ученик не отмечен как проголосовавший" })
            }
            const ids = log.chosenTeams.map((t) => t.teamId)
            const teams = await tx.team.updateMany({
                where: { teamId: { in: ids }, votesCount: { gt: 0 } },
                data: { votesCount: { decrement: 1 } }
            })
            if (!ids.length || teams.count !== ids.length) {
                throw new HTTPException(409, { message: "Данные журнала не совпадают со счётчиками команд" })
            }
        })
        publish("votes")
        return c.json({ ok: true })
    })
    .post("/logs/clear", zValidator("json", AdminConfirmSchema, validationHook), async (c) => {
        const { count } = await prisma.log.deleteMany()
        publish("logs")
        return c.json({ count })
    })
    .get("/logs", zValidator("query", AdminLogsQuerySchema, validationHook), async (c) => {
        const { limit, offset } = c.req.valid("query")

        const [items, total] = await Promise.all([
            prisma.log.findMany({
                take: limit,
                skip: offset,
                orderBy: [{ createdAt: "desc" }, { logId: "desc" }],
                include: {
                    votedStudent: {
                        select: { primaryName: true, secondaryName: true, familyName: true, studentClass: true }
                    },
                    chosenTeams: {
                        select: { teamId: true, teamName: true, teamClass: true }
                    }
                }
            }),
            prisma.log.count()
        ])

        return c.json({ items, pagination: { limit, offset, total } })
    })
    .post("/voting/:action", zValidator("param", AdminVotingParamSchema, validationHook), (c) => {
        const { action } = c.req.valid("param")
        const updated = setVotingConfig({ isActive: action === "enable" })
        publish("voting")
        return c.json({ ok: true, isActive: updated.isActive })
    })
    .post("/team/:action/:target", zValidator("param", AdminTeamsParamsSchema, validationHook), async (c) => {
        const { action, target } = c.req.valid("param")
        const isShown = action === "show"

        let updated: { count: number }

        if (target === "all") {
            updated = await prisma.team.updateMany({
                data: { is_shown: isShown }
            })
        } else {
            const { teams } = getVotingConfig()
            const teamIds = target === "phase1" ? teams.phase1_teams_ids : teams.phase2_teams_ids

            updated = await prisma.$transaction(async (tx) => {
                if (isShown) {
                    await tx.team.updateMany({ where: { teamId: { notIn: teamIds } }, data: { is_shown: false } })
                }
                const result = await tx.team.updateMany({
                    where: { teamId: { in: teamIds } },
                    data: { is_shown: isShown }
                })
                if (isShown && !result.count) throw new HTTPException(409, { message: "Нет команд для этого этапа" })
                return result
            })
        }

        publish("teams")
        return c.json({ ok: true, action, target, updatedCount: updated.count })
    })
