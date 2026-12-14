type SAME_SITE = "Strict" | "Lax" | "None"

export interface COOKIE_PARAMS {
    lifeTime?: number | string | Date, // Время жизни в секундах (number ==> Max-Age) или точная дата строкой/объектом Date (string|Date ==> Expires).
    path?:string,
    domain?: string | "GLOBAL",
    sameSite?: SAME_SITE,
    secure?: boolean,
    httpOnly?: boolean, // На клиенте JS не может установить true, но полезно для типизации/SSR.
    partitioned?: boolean
}

export type DELETE_COOKIE_PARAMS = Pick<COOKIE_PARAMS, "path" | "domain">

export function getGlobalSiteDomain(): string | undefined {
    /**
     * Функция возвращает глобальный URL адресс сайта (даже находсять на поддомене).
     * При работе на localhost или IP-адресе вернет undefined, проигнорировав куку.
     */
    if  (typeof window === "undefined") {return undefined}
    const hostname = window.location.hostname

    // Проверяем на localhost или IP-адреса т.к. в этом случае при передачи домена кука не сохранится.
    if (hostname === "localhost" || hostname === "127.0.0.1" || /^(\d+\.){3}\d+$/.test(hostname)) {
        return undefined; // Браузеры запрещают ставить общие куки для localhost и IP
    }

    const parts = hostname.split("."); // admin.example.ru" -> ["admin", "example", "ru"]
    return parts.length >= 2 ? `.${parts.slice(-2).join(".")}` : undefined;
}

export function getCookieByName(name: string): string | undefined {
    /**
     * Возвращает куку по названию. Если не находи куку возвращает undefined.
     */
    if (typeof document === "undefined") return undefined

    const specialChars = encodeURIComponent(name).replace(/([\.$?*|{}\(\)\[\]\\\/\+^])/g, '\\$1')
    const matches = document.cookie.match(new RegExp(`(?:^|; )${specialChars}=([^;]*)`))

    return matches ? decodeURIComponent(matches[1]) : undefined
}

export function getCookieByValue(value: string): string[] | undefined {
    /**
     * Ищет ВСЕ куки с указанным значением. Возвращает массив (пустой если не нашлись куки).
     */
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
        if (cookieValue === targetValue){foundNames.push(decodeURIComponent(cookieName))}
    }

    return foundNames
}

export function setCookie(name: string, value:string, params: COOKIE_PARAMS = {}) {
    /**
     * порядок параметров: name=value; Max-Age|Expires; Path; Domain; Secure; SameSite; HttpOnly; Partioned.
     * httpOnly куки нельзя прочитать в JS (Работает только на backend).
     */
    const _params: COOKIE_PARAMS = {...params}
    let _cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; `
    
    if (_params.sameSite === "None"){_params.secure = true} // Secure всегда true при SameSite = "None".

    // Валидация превиксов (__Secure-) и (__Host-).
    if (name.startsWith("__Secure-")){_params.secure=true}
    if (name.startsWith("__Host-")){
        _params.secure = true
        _params.path = "/"
        delete _params.domain
    }

    // Max-Age|Expires
    if (_params.lifeTime !== undefined){
        if (typeof _params.lifeTime === "number"){_cookie += `max-age=${_params.lifeTime}; `}
        else if (typeof _params.lifeTime === "string"){_cookie += `expires=${_params.lifeTime}; `}
        else if (_params.lifeTime instanceof Date){_cookie += `expires=${_params.lifeTime.toUTCString()}; `}
    }

    _cookie += `path=${_params.path || "/"}; `

    // Domain, global domain.
    const domain = _params.domain === "GLOBAL" ? getGlobalSiteDomain() : _params.domain;
    if (domain) { _cookie += `domain=${domain}; ` }

    if (_params.secure){_cookie += "secure; "}
    if (_params.sameSite){_cookie += `samesite=${_params.sameSite}; `}
    if (_params.httpOnly){_cookie += "httponly; "}
    if (_params.partitioned){_cookie += "partitioned"}

    if (typeof document !== "undefined"){document.cookie = _cookie}
}

export function deleteCookie(name: string, params: DELETE_COOKIE_PARAMS = {}){
    /**
     * Удаляет куку по её названию.
     */
    setCookie(name, "", {path : params.path || "/", domain : params.domain, lifeTime : -1})
}