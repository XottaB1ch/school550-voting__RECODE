import { streamSSE } from "hono/streaming"
import type { Context } from "hono"

type Change = "votes" | "teams" | "voting" | "results" | "logs" | "settings" | "banners"
const listeners = new Set<(change: Change) => void>()

export function publish(change: Change) {
    for (const listener of listeners) listener(change)
}

// Передаём только тип изменения, без данных участников, настроек и результатов.
export function events(c: Context) {
    c.header("X-Accel-Buffering", "no")
    c.header("Cache-Control", "no-store")
    return streamSSE(c, async (stream) => {
        function send(data: Change) {
            return void stream.writeSSE({ data }).catch(() => listeners.delete(send))
        }
        listeners.add(send)
        stream.onAbort(() => {
            listeners.delete(send)
        })
        try {
            await stream.writeSSE({ data: "ready" })
            while (!stream.aborted && !stream.closed) {
                await stream.sleep(15000)
                if (!stream.aborted) {
                    await stream.writeSSE({ data: "ping" })
                }
            }
        } finally {
            listeners.delete(send)
        }
    })
}
