import { randomUUID } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { Hono } from "hono"
import { HTTPException } from "hono/http-exception"
import { bodyLimit } from "hono/body-limit"
import { zValidator } from "@hono/zod-validator"
import sharp from "sharp"
import { z } from "zod"

import { getVotingConfig } from "../utils/config.ts"
import { publish } from "../utils/events.ts"
import { validationHook } from "../utils/validation.ts"

// Храним баннеры вне каталога, который заменяет deploy_windows_ps.ps1.
const dir = resolve(process.env.BANNER_DIR || "../voting-banners")
const manifest = join(dir, "index.json")
const options = z.object({ enabled: z.boolean(), seconds: z.int().min(1).max(3600) })
const maxImageBytes = 5 * 1024 * 1024
const uploadSchema = z.object({ image: z.file().max(maxImageBytes) })
const removeSchema = z.object({ id: z.uuid() })
const settingsSchema = options.partial()
const schema = options.extend({ ids: z.array(z.uuid()).max(20) })
type Playlist = z.infer<typeof schema>
function file(id: string) {
    return join(dir, id + ".webp")
}

function load(): Playlist {
    if (!existsSync(manifest)) return { enabled: false, seconds: 10, ids: [] }
    return schema.parse(JSON.parse(readFileSync(manifest, "utf8")))
}
function save(list: Playlist) {
    mkdirSync(dir, { recursive: true })
    const tmp = manifest + "." + randomUUID()
    writeFileSync(tmp, JSON.stringify(list))
    renameSync(tmp, manifest)
    publish("banners")
}
function visible() {
    const list = load()
    const closed = !getVotingConfig().isActive
    const enabled = closed && list.enabled
    return { ...list, enabled, ids: enabled ? list.ids : [], showOffer: closed && !list.ids.length }
}
async function image(id: string, list: Playlist) {
    if (!list.ids.includes(id)) throw new HTTPException(404)
    return new Response(new Uint8Array(await readFile(file(id))), {
        headers: {
            "Content-Type": "image/webp",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff"
        }
    })
}
export const publicBanners = new Hono()
    .get("/", (c) => {
        c.header("Cache-Control", "no-store")
        return c.json(visible())
    })
    .get("/:id", (c) => image(c.req.param("id"), visible()))

export const adminBanners = new Hono()
    .get("/", (c) => c.json(load()))
    .get("/:id", (c) => image(c.req.param("id"), load()))
    .post("/settings", zValidator("json", settingsSchema, validationHook), (c) => {
        save({ ...load(), ...c.req.valid("json") })
        return c.json({ ok: true })
    })
    .post(
        "/upload",
        bodyLimit({ maxSize: maxImageBytes + 16384 }),
        zValidator("form", uploadSchema, validationHook),
        async (c) => {
            const input = c.req.valid("form").image
            let data: Buffer
            try {
                const picture = sharp(await input.arrayBuffer(), { limitInputPixels: 25000000 })
                const meta = await picture.metadata()
                if (!["jpeg", "png", "webp"].includes(meta.format) || (meta.pages ?? 1) > 1) {
                    throw new Error("Unsupported format")
                }
                data = await picture
                    .rotate()
                    .resize(1920, 1200, { fit: "inside", withoutEnlargement: true })
                    .webp({ quality: 88 })
                    .toBuffer()
            } catch {
                throw new HTTPException(400, { message: "Нужен статичный JPG, PNG или WebP до 25 Мп." })
            }
            const list = load()
            if (list.ids.length >= 20) throw new HTTPException(409, { message: "Можно добавить до 20 баннеров." })
            const id = randomUUID()
            mkdirSync(dir, { recursive: true })
            writeFileSync(file(id), data, { flag: "wx" })
            try {
                save({ ...list, ids: [...list.ids, id] })
            } catch (error) {
                rmSync(file(id), { force: true })
                throw error
            }
            return c.json({ id })
        }
    )
    .post("/remove", zValidator("json", removeSchema, validationHook), (c) => {
        const { id } = c.req.valid("json")
        const list = load()
        if (!list.ids.includes(id)) throw new HTTPException(409, { message: "Баннер уже удалён." })
        save({ ...list, ids: list.ids.filter((item) => item !== id) })
        rmSync(file(id), { force: true })
        return c.json({ ok: true })
    })
