import { Hono } from "hono"
import { z } from "zod"
import { zValidator } from "@hono/zod-validator"
import { prisma } from "./db/prisma.js"
import { getVotingConfig } from "./config.js"

// 1. Описываем схему (заменяет тип VOTE_REQUEST и ручные проверки типов/дублей)
const VoteRequestSchema = z.object({
    studentId: z.number().int(),
    teamIds: z
        .array(z.number().int())
        .min(1, "At least one team must be selected")
        .refine((ids) => new Set(ids).size === ids.length, { message: "Duplicate team IDs are not allowed" }),
    fingerprint: z.string().min(1)
})

class VoteConflictError extends Error {}
class VoteTeamNotFoundError extends Error {}

const app = new Hono()

app.get("/config", async (c) => {
    const votingConfig = getVotingConfig()
    return c.json(votingConfig)
})

app.get("/students", async (c) => {
    const students = await prisma.student.findMany({
        where: {
            is_shown: true,
            is_voted: false
        }
    })
    return c.json(students)
})

app.get("/teams", async (c) => {
    const teams = await prisma.team.findMany({ where: {is_shown: true} })
    return c.json(teams)
})

app.get("/logs", async (c) => {
    const logs = await prisma.log.findMany()
    return c.json(logs)
})

app.post(
    "/vote",
    // 2. Подключаем middleware валидации
    zValidator("json", VoteRequestSchema, (result, c) => {
        if (!result.success) {
            // Возвращаем понятный формат ошибки 400, если валидация не прошла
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

        // 3. Получаем гарантированно валидные и типизированные данные
        const { studentId, teamIds, fingerprint } = c.req.valid("json")

        // Проверка бизнес-логики, зависящей от динамического конфига, остаётся в хендлере
        if (teamIds.length !== votingConfig.requiredTeamsCount) {
            return c.json({ error: "Invalid number of teams selected" }, 400)
        }

        try {
            const ipAddress = c.req.header("x-forwarded-for") || c.req.header("x-real-ip") || "unknown"
            
            await prisma.$transaction(async (tx) => {
                // Number(...) больше не нужен — Zod гарантировал, что это integer
                const student = await tx.student.findUnique({
                    where: { studentId }
                })
                if (!student) throw new VoteConflictError("Student not found")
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
                    where: { teamId: { in: teamIds } },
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
                        fingerprint,
                        ipAddress
                    }
                })
            })

            return c.json({ message: "Vote processed successfully" }, 200)

        } catch (error: unknown) {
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

export default app