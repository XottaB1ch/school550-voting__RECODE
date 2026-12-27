// Модуль используется и на сервере, и в браузере. Не добавляйте зависимости от Node.js.
function classKey(value: string) {
    return value
        .toUpperCase()
        .replace(/[\s.«»"\u2013\u2014-]/g, "")
        .replace(/A/g, "А")
}

export function sameClass(studentClass: string, teamClass: string) {
    const key = classKey(studentClass)
    return !!key && key === classKey(teamClass)
}
