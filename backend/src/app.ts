import { Hono } from "hono"
import type { HttpBindings } from "@hono/node-server"
import { cors } from "hono/cors"
import { HTTPException } from "hono/http-exception"

import { HttpError } from "./utils/voting_errors.ts"
import { publicRouter } from "./routes/publicRouter.ts"
import { adminRouter } from "./routes/adminRouter.ts"

const app = new Hono<{ Bindings: HttpBindings }>()

app.use("/*", cors({
    origin: (origin) => {
        if (!origin) return "https://school550-voting.ru"
        if (origin === "https://school550-voting.ru" || /^https:\/\/[a-zA-Z0-9-]+\.school550-voting\.ru$/.test(origin)) return origin
        return null
    },
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Accept", "Authorization"]
}))

app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message, code: err.code }, err.status)
    if (err instanceof HTTPException) return err.getResponse()
    console.error("Unhandled error", err)
    return c.json( { error: "Internal server error", code: "INTERNAL_ERROR" }, 500 )
})

//==========================================
//API ДЛЯ ПРОСТОГО ЛЮДА (Voting, results)
//==========================================

app.route("/", publicRouter)

//==========================================
//API ДЛЯ ШЕДЕВРО-БАЯР И ГОСПОД (Admin).
//==========================================

app.route("/admin", adminRouter)

export default app