import { Hono } from "hono"
import { prisma } from "./db/prisma.js"
import { getVotingConfig, getAdminConfig } from "./config.js"

type VOTE_REQUEST = {
    studentId: number
    teamIds: number[]
    fingerprint: string
}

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

    const { studentId, teamIds, fingerprint } = await c.req.json<VOTE_REQUEST>()
    if (typeof studentId !== "number" || !Number.isInteger(studentId)) return c.json({ error: "Invalid type of studentId" }, 400)
    if (
        teamIds === undefined || 
        !Array.isArray(teamIds) || 
        !teamIds.every((id) => typeof id === "number" && Number.isInteger(id))
    ) {return c.json({ error: "Invalid type of teamIds" }, 400)}
    if (typeof fingerprint !== "string") return c.json({ error: "Invalid fingerprint" }, 400)
    

    const student = await prisma.student.findUnique({ where: {studentId: Number(studentId)} })
    if (!student) return c.json({ error: "Student not found" }, 404)
    if (student.is_voted) return c.json({ error: "Student has already voted" }, 409)

    if (teamIds.length === 0) return c.json({ error: "At least one team must be selected" }, 400)
    if ([...new Set(teamIds.map(Number))].length !== teamIds.length) return c.json({ error: "Duplicate team IDs are not allowed" }, 400)
    if (teamIds.length !== votingConfig.requiredTeamsCount)  return c.json({ error: "Invalid number of teams selected" }, 400)
    for (const teamId of teamIds) {
        const team = await prisma.team.findUnique({ where: {teamId: Number(teamId)} })
        if (!team) return c.json({ error: `One or more teams not found (${teamId})` }, 404)
    }

    try {
        const ipAddress = c.req.header("x-forwarded-for") || c.req.header("x-real-ip") || "unknown"
        const [] = await prisma.$transaction([ 

            prisma.student.update({
                where: { studentId: Number(studentId) },
                data: { is_voted: true }
            }),

            prisma.team.updateMany({
                where: { teamId: { in: teamIds.map(Number) } },
                data: { votesCount: { increment: 1 } }
            }),

            prisma.log.create({
                data: {
                    votedStudentId: Number(studentId),
                    chosenTeams: {connect: teamIds.map((id) => ({ teamId: Number(id) }))},
                    fingerprint : fingerprint,
                    ipAddress : ipAddress
                }
            })
        ])

        return c.json({ message: "Vote processed successfully"}, 200)

    } catch (error: any) {return c.json({ error: "Failed to process vote" }, 500)}
})

export default app