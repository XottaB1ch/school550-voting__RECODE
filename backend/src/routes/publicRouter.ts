import { Hono } from "hono"
import type { HttpBindings } from "@hono/node-server"
import { zValidator } from "@hono/zod-validator"
import { z } from "zod"

import { prisma } from "../db/prisma.js"
import { getVotingConfig } from "../utils/config.ts"
import { validationHook } from "../utils/validation.ts"
import {
    VotingInactiveError,
    InvalidTeamsCountError,
    StudentNotFoundError,
    VoteAuthError,
    AlreadyVotedError,
    VoteTeamNotFoundError
} from "../utils/voting_errors.ts"

const VoteRequestSchema = z.object({
    studentId: z.number().int(),
    password: z.string().min(1, "Password is required"),
    teamIds: z
        .array(z.number().int())
        .min(1, "At least one team must be selected")
        .refine((ids) => new Set(ids).size === ids.length, { message: "Duplicate team IDs are not allowed" })
})

export const publicRouter = new Hono<{ Bindings: HttpBindings }>()
    .get("/config", (c) => {
        return c.json(getVotingConfig())
    })
    .get("/calendar", async (c) => {
        // YYYY-MM-DD strings sort chronologically.
        const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" })
        const { _min } = await prisma.student.aggregate({
            where: { password: { gte: "1000-01-01", lte: today } },
            _min: { password: true }
        })
        return c.json({ minYear: _min.password ? Number(_min.password.slice(0, 4)) : null })
    })
    .get("/students", async (c) => {
        const students = await prisma.student.findMany({
            where: { is_shown: true, is_voted: false },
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
    .get("/teams", async (c) => {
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
    .post("/vote", zValidator("json", VoteRequestSchema, validationHook), async (c) => {
        const votingConfig = getVotingConfig()
        if (!votingConfig.isActive) throw new VotingInactiveError()

        const { studentId, password, teamIds } = c.req.valid("json")
        if (teamIds.length !== votingConfig.requiredTeamsCount) throw new InvalidTeamsCountError()

        const ipAddress = c.env.incoming.socket.remoteAddress || "unknown"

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
                where: { teamId: { in: teamIds }, is_shown: true },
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

        return c.json({ ok: true, message: "Vote processed successfully" }, 200)
    })
