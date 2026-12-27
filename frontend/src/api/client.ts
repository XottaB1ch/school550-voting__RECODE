import { hc } from "hono/client"

import type { PublicAppType, AdminAppType } from "../../../backend/src/types/api"

export const BASE_URL = import.meta.env.DEV ? "/api" : import.meta.env.VITE_API_URL || "https://api.school550-voting.ru"

export const publicApi = hc<PublicAppType>(BASE_URL)

export const adminApi = hc<AdminAppType>(`${BASE_URL}/admin`, {
    headers: (): Record<string, string> => {
        const token = localStorage.getItem("admin_token")
        return token ? { Authorization: `Bearer ${token}` } : {}
    }
})
