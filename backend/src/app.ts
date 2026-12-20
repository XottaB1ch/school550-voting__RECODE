import { Hono } from "hono"
import { prisma } from "./db/prisma.js"
import { getVotingConfig } from "./config.js"

type VOTE_REQUEST = {
    studentId: number
    teamIds: number[]
    fingerprint: string
}

class VoteConflictError extends Error {}
class VoteTeamNotFoundError extends Error {}

const app = new Hono()

app.get("/", (c) => { return c.text("Hello, World!") })

app.get("/students", async (c) => {
    const students = await prisma.student.findMany()
    return c.json(students)
})

app.get("/teams", async (c) => {
    const teams = await prisma.team.findMany()
    return c.json(teams)
})

app.get("/logs", async (c) => {
    const logs = await prisma.log.findMany()
    return c.json(logs)
})

app.post("/vote", async (c) => {
    const votingConfig = getVotingConfig()
    if (!votingConfig.isActive) return c.json({ error: "Voting is currently inactive" }, 403)

    let body: unknown
    try {
        body = await c.req.json()
    } catch {
        return c.json({ error: "Invalid JSON body" }, 400)
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return c.json({ error: "Invalid request body" }, 400)
    }

    const { studentId, teamIds, fingerprint } = body as VOTE_REQUEST
    if (typeof studentId !== "number" || !Number.isInteger(studentId)) return c.json({ error: "Invalid type of studentId" }, 400)
    if (
        teamIds === undefined ||
        !Array.isArray(teamIds) ||
        !teamIds.every((id) => typeof id === "number" && Number.isInteger(id))
    ) {return c.json({ error: "Invalid type of teamIds" }, 400)}
    if (typeof fingerprint !== "string") return c.json({ error: "Invalid fingerprint" }, 400)

    if (teamIds.length === 0) return c.json({ error: "At least one team must be selected" }, 400)
    if ([...new Set(teamIds.map(Number))].length !== teamIds.length) return c.json({ error: "Duplicate team IDs are not allowed" }, 400)
    if (teamIds.length !== votingConfig.requiredTeamsCount)  return c.json({ error: "Invalid number of teams selected" }, 400)

    try {
        const ipAddress = c.req.header("x-forwarded-for") || c.req.header("x-real-ip") || "unknown"
        await prisma.$transaction(async (tx) => {
            const student = await tx.student.findUnique({
                where: { studentId: Number(studentId) }
            })
            if (!student) throw new VoteConflictError("Student not found")
            if (student.is_voted) throw new VoteConflictError("Student has already voted")

            const studentUpdate = await tx.student.updateMany({
                where: {
                    studentId: Number(studentId),
                    is_voted: false
                },
                data: { is_voted: true }
            })
            if (studentUpdate.count !== 1) throw new VoteConflictError("Student has already voted")

            const teams = await tx.team.findMany({
                where: { teamId: { in: teamIds.map(Number) } },
                select: { teamId: true }
            })
            if (teams.length !== teamIds.length) throw new VoteTeamNotFoundError("One or more teams not found")

            await tx.team.updateMany({
                where: { teamId: { in: teamIds.map(Number) } },
                data: { votesCount: { increment: 1 } }
            })

            await tx.log.create({
                data: {
                    votedStudentId: Number(studentId),
                    chosenTeams: { connect: teamIds.map((id) => ({ teamId: Number(id) })) },
                    fingerprint,
                    ipAddress
                }
            })
        })

        return c.json({ message: "Vote processed successfully" }, 200)

    } catch (error: unknown) {
        if (error instanceof VoteConflictError) {
            if (error.message === "Student not found") {
                return c.json({ error: "Student not found" }, 404)
            }
            return c.json({ error: "Student has already voted" }, 409)
        }
        if (error instanceof VoteTeamNotFoundError) {
            return c.json({ error: "One or more teams not found" }, 404)
        }
        console.error("Failed to process vote", error)
        return c.json({ error: "Failed to process vote" }, 500)
    }
})

export default app