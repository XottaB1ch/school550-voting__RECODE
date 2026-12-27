import type { InferResponseType } from "hono/client"

import { adminApi } from "@/api/client"

export type Settings = InferResponseType<typeof adminApi.config.$get>
export type OverviewData = InferResponseType<typeof adminApi.overview.$get>

export async function read<
    T extends {
        ok: boolean
        status: number
        json(): Promise<unknown>
        text(): Promise<string>
    }
>(request: Promise<T>): Promise<Awaited<ReturnType<Exclude<T, { status: 400 }>["json"]>>> {
    const response = await request
    if (response.status === 401) {
        window.dispatchEvent(new Event("admin-expired"))
        throw new Error("Сессия истекла")
    }
    if (!response.ok) {
        if (response.status === 413) throw new Error("Сервер отклонил файл из-за размера. Уменьшите изображение.")
        const message = await response.text()
        throw new Error(
            response.status === 409 || (response.status === 400 && !message.startsWith("{"))
                ? message
                : response.status === 400
                  ? "Проверьте заполненные поля"
                  : "Не удалось выполнить запрос"
        )
    }
    return (await response.json()) as Awaited<ReturnType<Exclude<T, { status: 400 }>["json"]>>
}
export function timeout() {
    return { init: { signal: AbortSignal.timeout(12000) } }
}
export function getSettings() {
    return read(adminApi.config.$get({}, timeout()))
}
export function getOverview() {
    return read(adminApi.overview.$get({}, timeout()))
}
export function errorText(error: unknown) {
    return error instanceof Error && !(error instanceof TypeError || error instanceof DOMException)
        ? error.message
        : "Нет ответа от сервера. Проверьте подключение."
}
