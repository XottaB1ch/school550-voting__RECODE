import { Hono } from "hono"
import type { HttpBindings } from "@hono/node-server"
import { zValidator } from "@hono/zod-validator"
import { z } from "zod"

import { prisma } from "../db/prisma.ts"

import { publicBanners } from "./banners.ts"

import { sameClass } from "../utils/classMatch.ts"
import { getVotingConfig } from "../utils/config.ts"
import { getResultsConfig } from "../utils/settings.ts"
import { events, publish } from "../utils/events.ts"
import { validationHook } from "../utils/validation.ts"
import {
    VotingInactiveError,
    InvalidTeamsCountError,
    StudentNotFoundError,
    VoteAuthError,
    AlreadyVotedError,
    VoteTeamNotFoundError
} from "../utils/votingErrors.ts"

const russianOrder = new Intl.Collator("ru", { numeric: true, sensitivity: "base" })

const VoteRequestSchema = z.object({
    studentId: z.number().int(),
    password: z.string().min(1, "Password is required"),
    teamIds: z
        .array(z.number().int())
        .min(1, "At least one team must be selected")
        .refine((ids) => new Set(ids).size === ids.length, { message: "Duplicate team IDs are not allowed" })
})

export const publicRouter = new Hono<{ Bindings: HttpBindings }>()
    .route("/banners", publicBanners)
    .get("/events", events)
    .get("/results", async (c) => {
        c.header("Cache-Control", "no-store")
        const settings = getResultsConfig()
        const teams = settings.visible
            ? await prisma.team.findMany({
                  where: { is_shown: true },
                  orderBy: { teamId: "asc" },
                  select: { teamId: true, teamName: true, teamClass: true, votesCount: true }
              })
            : []
        return c.json({ settings, teams })
    })
    .get("/config", (c) => {
        const { isActive, requiredTeamsCount, allowOwnClass = true } = getVotingConfig()
        return c.json({ isActive, requiredTeamsCount, allowOwnClass })
    })
    .get("/calendar", async (c) => {
        // В формате YYYY-MM-DD строковый порядок совпадает с хронологическим.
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
        const sorted = students
            .map((student) => ({
                student,
                classKey: student.studentClass.replace(/[\s.«»"-]/g, "")
            }))
            .sort(
                (a, b) =>
                    Number(!/^\d/.test(a.classKey)) - Number(!/^\d/.test(b.classKey)) ||
                    russianOrder.compare(a.classKey, b.classKey) ||
                    russianOrder.compare(a.student.familyName, b.student.familyName) ||
                    russianOrder.compare(a.student.primaryName, b.student.primaryName) ||
                    russianOrder.compare(a.student.secondaryName, b.student.secondaryName) ||
                    a.student.studentId - b.student.studentId
            )
        return c.json(sorted.map(({ student }) => student))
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
        return c.json(getResultsConfig().visible ? teams : teams.map((team) => ({ ...team, votesCount: 0 })))
    })
    .post("/vote", zValidator("json", VoteRequestSchema, validationHook), async (c) => {
        const votingConfig = getVotingConfig()
        if (!votingConfig.isActive) throw new VotingInactiveError()

        const { studentId, password, teamIds } = c.req.valid("json")
        if (teamIds.length !== votingConfig.requiredTeamsCount) throw new InvalidTeamsCountError()

        const ipAddress = c.env.incoming.socket.remoteAddress || "unknown"

        const recorded = await prisma.$transaction(async (tx) => {
            const student = await tx.student.findUnique({
                where: { studentId },
                select: { password: true, is_voted: true, studentClass: true }
            })
            if (!student) throw new StudentNotFoundError()
            if (student.password !== password) throw new VoteAuthError()
            if (student.is_voted) throw new AlreadyVotedError()

            const teams = await tx.team.findMany({
                where: { teamId: { in: teamIds }, is_shown: true },
                select: { teamClass: true }
            })
            if (teams.length !== teamIds.length) throw new VoteTeamNotFoundError()
            if (
                votingConfig.allowOwnClass === false &&
                teams.some((t) => sameClass(student.studentClass, t.teamClass))
            ) {
                return false
            }

            const studentUpdate = await tx.student.updateMany({
                where: { studentId, is_voted: false },
                data: { is_voted: true }
            })
            if (studentUpdate.count !== 1) throw new AlreadyVotedError()

            await tx.team.updateMany({
                where: { teamId: { in: teamIds } },
                data: { votesCount: { increment: 1 } }
            })

            await tx.log.create({
                select: { logId: true },
                data: {
                    votedStudentId: studentId,
                    chosenTeams: { connect: teamIds.map((id) => ({ teamId: id })) },
                    ipAddress
                }
            })
            return true
        })

        if (!recorded) return c.json({ code: "OWN_CLASS_FORBIDDEN", error: "Нельзя голосовать за свой класс" }, 403)
        publish("votes")
        return c.json({ ok: true, message: "Vote processed successfully" }, 200)
    })
