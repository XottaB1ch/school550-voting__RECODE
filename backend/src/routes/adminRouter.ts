import { Hono } from "hono"
import { HTTPException } from "hono/http-exception"
import type { HttpBindings } from "@hono/node-server"
import { sign, verify } from "hono/jwt"
import { zValidator } from "@hono/zod-validator"
import { z } from "zod"
import bcrypt from "bcryptjs"

import { prisma } from "../db/prisma.js"
import { getAdminConfig, getVotingConfig, setVotingConfig } from "../utils/config.ts"
import { validationHook } from "../utils/validation.ts"
import {
    AdminAuthError,
    ServerConfigError
} from "../utils/voting_errors.ts"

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
        return c.json({ token })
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

        await next()
    })

export const adminRouter = authRouter
    .get("/logs", zValidator("query", AdminLogsQuerySchema, validationHook), async (c) => {
        const { limit, offset } = c.req.valid("query")

        const [items, total] = await Promise.all([
            prisma.log.findMany({
                take: limit,
                skip: offset,
                orderBy: [{ createdAt: "desc" }, { logId: "desc" }],
                include: {
                    chosenTeams: {
                        select: { teamId: true, teamName: true }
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
            const votingConfig = getVotingConfig()
            const configKey = target === "phase1" ? "phase1_teams_ids" : "phase2_teams_ids"
            const teamIdsRaw = votingConfig.teams[configKey]

            updated = await prisma.team.updateMany({
                where: { teamId: { in: teamIdsRaw } },
                data: { is_shown: isShown }
            })
        }

        return c.json({ ok: true, action, target, updatedCount: updated.count })
    })
