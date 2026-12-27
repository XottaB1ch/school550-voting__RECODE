type SameSite = "Strict" | "Lax" | "None"

export interface CookieParams {
    lifeTime?: number | string | Date // Число задаёт Max-Age в секундах, строка или дата - Expires.
    path?: string
    domain?: string | "GLOBAL"
    sameSite?: SameSite
    secure?: boolean
    partitioned?: boolean
}

export type DeleteCookieParams = Pick<CookieParams, "path" | "domain">

export function getGlobalSiteDomain(): string | undefined {
    if (typeof window === "undefined") return undefined
    const hostname = window.location.hostname

    if (hostname === "localhost" || hostname === "127.0.0.1" || /^(\d+\.){3}\d+$/.test(hostname)) {
        return undefined // Браузеры запрещают ставить общие куки для localhost и IP
    }

    const parts = hostname.split(".")
    return parts.length >= 2 ? `.${parts.slice(-2).join(".")}` : undefined
}

export function getCookieByName(name: string): string | undefined {
    if (typeof document === "undefined") return undefined

    const specialChars = encodeURIComponent(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const matches = document.cookie.match(new RegExp(`(?:^|; )${specialChars}=([^;]*)`))

    return matches ? decodeURIComponent(matches[1]) : undefined
}

export function getCookieByValue(value: string): string[] | undefined {
    if (typeof document === "undefined") return []

    const cookies = document.cookie.split("; ")
    const foundNames: string[] = []
    const targetValue = encodeURIComponent(value)

    for (const cookie of cookies) {
        if (!cookie) continue
        const eqIdx = cookie.indexOf("=")
        if (eqIdx === -1) continue
        const cookieName = cookie.slice(0, eqIdx)
        const cookieValue = cookie.slice(eqIdx + 1)
        if (cookieValue === targetValue) {
            foundNames.push(decodeURIComponent(cookieName))
        }
    }

    return foundNames
}

export function setCookie(name: string, value: string, params: CookieParams = {}) {
    const options: CookieParams = { ...params }
    let cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; `

    if (options.sameSite === "None") {
        options.secure = true
    } // Secure всегда true при SameSite = "None".

    // Проверка префиксов (__Secure-) и (__Host-).
    if (name.startsWith("__Secure-")) {
        options.secure = true
    }
    if (name.startsWith("__Host-")) {
        options.secure = true
        options.path = "/"
        delete options.domain
    }

    // Max-Age|Expires
    if (options.lifeTime !== undefined) {
        if (typeof options.lifeTime === "number") {
            cookie += `max-age=${options.lifeTime}; `
        } else if (typeof options.lifeTime === "string") {
            cookie += `expires=${options.lifeTime}; `
        } else if (options.lifeTime instanceof Date) {
            cookie += `expires=${options.lifeTime.toUTCString()}; `
        }
    }

    cookie += `path=${options.path || "/"}; `

    // Домен для всех поддоменов или для конкретного сайта.
    const domain = options.domain === "GLOBAL" ? getGlobalSiteDomain() : options.domain
    if (domain) {
        cookie += `domain=${domain}; `
    }

    if (options.secure) {
        cookie += "secure; "
    }
    if (options.sameSite) {
        cookie += `samesite=${options.sameSite}; `
    }
    if (options.partitioned) {
        cookie += "partitioned"
    }

    if (typeof document !== "undefined") {
        document.cookie = cookie
    }
}

export function deleteCookie(name: string, params: DeleteCookieParams = {}) {
    setCookie(name, "", { path: params.path || "/", domain: params.domain, lifeTime: -1 })
}
