import "dotenv/config"
import { serve } from "@hono/node-server"
import app from "./app.js"
import { prisma } from "./db/prisma.js"

const port = Number(process.env.PORT ?? "3000")

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.")
}

const hostname = process.env.DEV_LOOPBACK === "1" ? "127.0.0.1" : undefined
const server = serve({ fetch: app.fetch, port, hostname }, (info) => {
    console.log(`Server is running on http://localhost:${info.port}`)
})

let isShuttingDown = false

const shutdown = () => {
    if (isShuttingDown) {
        return
    }
	
    isShuttingDown = true
    server.close((error) => {
        if (error) {
            console.error("Failed to close HTTP server", error)
            process.exitCode = 1
        }
		
        void prisma.$disconnect().catch((disconnectError: unknown) => {
            console.error("Failed to disconnect Prisma", disconnectError)
            process.exitCode = 1
        })
    })
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)
