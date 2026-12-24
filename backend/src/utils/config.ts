import type { AdminConfig, VotingConfig, DeepPartial } from "../types/config.js"
import fs from "node:fs"
import path from "node:path"
import { ServerConfigError } from "./voting_errors.ts"

//==========================================
// Live-геттер с кэшем по mtimeMs
//==========================================

export function createLiveConfig<T>(filename: string, validate: (value: unknown) => value is T): () => T {
    const filePath = path.join(process.cwd(), "configs", filename)

    let cachedData: T | null = null
    let lastModifiedTime = 0

    return () => {
        try {
            const stats = fs.statSync(filePath)

            if (!cachedData || stats.mtimeMs !== lastModifiedTime) {
                const rawData = fs.readFileSync(filePath, "utf-8")
                const parsedData: unknown = JSON.parse(rawData)
                if (!validate(parsedData)) {
                    throw new Error(`Invalid config structure: ${filename}`)
                }
                cachedData = parsedData
                lastModifiedTime = stats.mtimeMs
                console.log(`[Config] Config updated: ${filename}`)
            }

            return cachedData
        } catch (error) {
            console.error(`[Config] Read error ${filename}:`, error)
            throw new ServerConfigError(`Unable to load valid config: ${filename}`)
        }
    }
}

//==========================================
// Валидаторы
//==========================================

function isNumberArray(value: unknown): value is number[] {
    return Array.isArray(value) && value.every((item) => typeof item === "number" && Number.isInteger(item))
}

function isVotingConfig(value: unknown): value is VotingConfig {
    if (typeof value !== "object" || value === null) return false
    const config = value as Record<string, unknown>
    if (config["allowOwnClass"] !== undefined && typeof config["allowOwnClass"] !== "boolean") return false
    if (typeof config["isActive"] !== "boolean") return false
    if (typeof config["requiredTeamsCount"] !== "number" ||
        !Number.isInteger(config["requiredTeamsCount"]) ||
        config["requiredTeamsCount"] < 1) return false

    if (typeof config["teams"] !== "object" || config["teams"] === null) return false
    const teams = config["teams"] as Record<string, unknown>
    return isNumberArray(teams["phase1_teams_ids"]) && isNumberArray(teams["phase2_teams_ids"])
}

function isAdminConfig(value: unknown): value is AdminConfig {
    if (typeof value !== "object" || value === null) return false
    const config = value as Record<string, unknown>
    if (typeof config["session"] !== "object" || config["session"] === null) return false
    if (typeof config["intervalsMs"] !== "object" || config["intervalsMs"] === null) return false
    const session = config["session"] as Record<string, unknown>
    const intervals = config["intervalsMs"] as Record<string, unknown>

    return typeof session["name"] === "string" &&
        typeof session["lifetimeSec"] === "number" &&
        Number.isInteger(session["lifetimeSec"]) &&
        typeof intervals["refresh"] === "number" &&
        Number.isInteger(intervals["refresh"]) &&
        typeof intervals["logsRefresh"] === "number" &&
        Number.isInteger(intervals["logsRefresh"]) &&
        typeof intervals["statusCheck"] === "number" &&
        Number.isInteger(intervals["statusCheck"])
}

//==========================================
// Геттеры
//==========================================

export const getVotingConfig = createLiveConfig<VotingConfig>("voting_config.json", isVotingConfig)
export const getAdminConfig = createLiveConfig<AdminConfig>("admin_config.json", isAdminConfig)

//==========================================
// Deep partial + deep merge — для частичных апдейтов
//==========================================

function deepMerge<T>(base: T, patch: DeepPartial<T>): T {
    // Массив в патче — заменяем целиком (не мержим поэлементно)
    if (Array.isArray(patch)) return structuredClone(patch) as T

    // Примитив / null — заменяем целиком
    if (patch === null || typeof patch !== "object") return patch as T

    // База не объект — доверяем патчу
    if (base === null || typeof base !== "object" || Array.isArray(base)) {
        return structuredClone(patch) as T
    }

    // Клонируем базу целиком — чтобы результат не делил ссылки с кэшем
    const result = structuredClone(base) as Record<string, unknown>

    for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
        if (value === undefined) continue
        const baseValue = (base as Record<string, unknown>)[key]
        if (
            value !== null &&
            typeof value === "object" &&
            !Array.isArray(value) &&
            baseValue !== null &&
            typeof baseValue === "object" &&
            !Array.isArray(baseValue)
        ) {
            result[key] = deepMerge(baseValue, value)
        } else {
            result[key] = value
        }
    }

    return result as T
}

//==========================================
// Атомарная запись
//==========================================

export function writeConfigAtomic<T>(filename: string, value: T): void {
    const filePath = path.join(process.cwd(), "configs", filename)
    const tmpPath = `${filePath}.tmp`

    // tmp + rename — никто не увидит полузаписанный файл.
    // rename на POSIX и Windows (Node) перезаписывает существующий файл.
    fs.writeFileSync(tmpPath, JSON.stringify(value, null, 2) + "\n", "utf-8")
    fs.renameSync(tmpPath, filePath)
    // mtimeMs изменился → следующий getVotingConfig()/getAdminConfig()
    // сам перечитает файл с диска. Инвалидировать кэш вручную не нужно.
}

//==========================================
// Сеттеры — передаём частичный объект с новыми значениями
//==========================================

/**
 * Обновляет voting_config.json. Принимает частичный объект VotingConfig.
 * Остальные поля остаются как были (deep merge с текущим валидированным конфигом).
 * Возвращает итоговый конфиг.
 *
 * Примеры:
 *   setVotingConfig({ isActive: false })
 *   setVotingConfig({ requiredTeamsCount: 3 })
 *   setVotingConfig({ teams: { phase1_teams_ids: [1, 2, 3] } })
 *   setVotingConfig({ isActive: false, requiredTeamsCount: 2 })
 */
export function setVotingConfig(patch: DeepPartial<VotingConfig>): VotingConfig {
    const next = deepMerge(getVotingConfig(), patch)
    if (!isVotingConfig(next)) {
        throw new ServerConfigError("Invalid voting config after merge, refusing to write")
    }
    writeConfigAtomic("voting_config.json", next)
    return next
}

/**
 * Обновляет admin_config.json. Принимает частичный объект AdminConfig.
 *
 * Примеры:
 *   setAdminConfig({ session: { lifetimeSec: 3600 } })
 *   setAdminConfig({ intervalsMs: { refresh: 5000 } })
 */
export function setAdminConfig(patch: DeepPartial<AdminConfig>): AdminConfig {
    const next = deepMerge(getAdminConfig(), patch)
    if (!isAdminConfig(next)) {
        throw new ServerConfigError("Invalid admin config after merge, refusing to write")
    }
    writeConfigAtomic("admin_config.json", next)
    return next
}
