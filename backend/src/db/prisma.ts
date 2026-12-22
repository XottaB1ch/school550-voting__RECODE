import "dotenv/config"
import { PrismaMariaDb } from "@prisma/adapter-mariadb"
import { PrismaClient } from "../generated/prisma/client.js"

const databaseUrl = process.env["DATABASE_URL"]

if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to initialize Prisma.")
}

const connectionUrl = new URL(databaseUrl)

if (connectionUrl.protocol !== "mysql:") {
    throw new Error("DATABASE_URL must use the mysql:// protocol.")
}

const database = decodeURIComponent(connectionUrl.pathname.slice(1))

if (!connectionUrl.hostname || !connectionUrl.username || !database) {
    throw new Error("DATABASE_URL must include a host, username, and database.")
}

const adapter = new PrismaMariaDb({
    host: connectionUrl.hostname,
    port: Number(connectionUrl.port || 3306),
    user: decodeURIComponent(connectionUrl.username),
    password: decodeURIComponent(connectionUrl.password),
    database
})

export const prisma = new PrismaClient({ adapter })
