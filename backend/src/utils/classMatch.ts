// Shared by the API and both voting forms. Keep this module browser-safe.
function classKey(value: string) {
    return value.toUpperCase().replace(/[\s.«»"–—-]/g, "").replace(/A/g, "А")
}

export function sameClass(studentClass: string, teamClass: string) {
    const key = classKey(studentClass)
    return !!key && key === classKey(teamClass)
}
