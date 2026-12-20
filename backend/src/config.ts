import fs from "node:fs"
import path from "node:path"

export interface VotingConfig {
  isActive: boolean
  requiredTeamsCount: number
  teams: {
    phase1_teams: string[]
    phase2_teams: string[]
  }
}

export interface AdminConfig {
  session: {
    name: string
    lifetimeSec: number
  }
  intervalsMs: {
    refresh: number
    logsRefresh: number
    statusCheck: number
  }
  security: {
    allowedIps: string[]
  }
}

// Фабрика для создания "умного" геттера с кэшированием по времени изменения файла
function createLiveConfig<T>(filename: string, validate: (value: unknown) => value is T): () => T {
  const filePath = path.join(process.cwd(), "configs", filename)
  
  let cachedData: T | null = null
  let lastModifiedTime = 0

  return () => {
    try {
        // Быстрая проверка метаданных файла без чтения его содержимого
        const stats = fs.statSync(filePath)

        // Если файл еще не читали или он был изменен с момента последнего чтения
        if (!cachedData || stats.mtimeMs !== lastModifiedTime) {
            const rawData = fs.readFileSync(filePath, "utf-8")
            const parsedData: unknown = JSON.parse(rawData)
            if (!validate(parsedData)) {
                throw new Error(`Invalid config structure: ${filename}`)
            }
            cachedData = parsedData
            lastModifiedTime = stats.mtimeMs
            console.log(`[Config] Обновлен конфиг: ${filename}`)
        }

        return cachedData
    } catch (error) {
        console.error(`[Config] Ошибка чтения ${filename}:`, error)
        /**
         * Если в файле случайно допустили синтаксическую ошибку при правке на сервере,
         * но в памяти уже есть старая рабочая версия — возвращаем её, чтобы сервер не упал!
         */
        if (cachedData) return cachedData
        throw error
    }
  }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

function isVotingConfig(value: unknown): value is VotingConfig {
  if (typeof value !== "object" || value === null) return false
  const config = value as Record<string, unknown>
  if (typeof config["isActive"] !== "boolean") return false
  if (typeof config["requiredTeamsCount"] !== "number" ||
      !Number.isInteger(config["requiredTeamsCount"]) ||
      config["requiredTeamsCount"] < 1) return false

  if (typeof config["teams"] !== "object" || config["teams"] === null) return false
  const teams = config["teams"] as Record<string, unknown>
  return isStringArray(teams["phase1_teams"]) && isStringArray(teams["phase2_teams"])
}

function isAdminConfig(value: unknown): value is AdminConfig {
  if (typeof value !== "object" || value === null) return false
  const config = value as Record<string, unknown>
  if (typeof config["session"] !== "object" || config["session"] === null) return false
  if (typeof config["intervalsMs"] !== "object" || config["intervalsMs"] === null) return false
  if (typeof config["security"] !== "object" || config["security"] === null) return false

  const session = config["session"] as Record<string, unknown>
  const intervals = config["intervalsMs"] as Record<string, unknown>
  const security = config["security"] as Record<string, unknown>

  return typeof session["name"] === "string" &&
    typeof session["lifetimeSec"] === "number" &&
    Number.isInteger(session["lifetimeSec"]) &&
    typeof intervals["refresh"] === "number" &&
    Number.isInteger(intervals["refresh"]) &&
    typeof intervals["logsRefresh"] === "number" &&
    Number.isInteger(intervals["logsRefresh"]) &&
    typeof intervals["statusCheck"] === "number" &&
    Number.isInteger(intervals["statusCheck"]) &&
    isStringArray(security["allowedIps"])
}

export const getVotingConfig = createLiveConfig<VotingConfig>("voting_config.json", isVotingConfig)
export const getAdminConfig = createLiveConfig<AdminConfig>("admin_config.json", isAdminConfig)