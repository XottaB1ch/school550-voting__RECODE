import fs from "node:fs"
import path from "node:path"

export interface VotingConfig {
  isActive: boolean
  requiredTeamsCount: number
  teams: {
    phase1: string[]
    phase2: string[]
  }
}

export interface AdminConfig {
  session_name: string
  session_lifetime: number
  refresh_interval: number
  logs_refresh_interval: number
  status_check_interval_ms: number
  allowed_ips: string[]
  use_strict_transport: boolean
}

// Фабрика для создания "умного" геттера с кэшированием по времени изменения файла
function createLiveConfig<T>(filename: string): () => T {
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
            cachedData = JSON.parse(rawData) as T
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

export const getVotingConfig = createLiveConfig<VotingConfig>("voting_config.json")
export const getAdminConfig = createLiveConfig<AdminConfig>("admin_config.json")