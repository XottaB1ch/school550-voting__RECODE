export interface VotingConfig {
    isActive: boolean
    allowOwnClass?: boolean
    requiredTeamsCount: number
    teams: {
        phase1_teams_ids: number[]
        phase2_teams_ids: number[]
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
}

export type DeepPartial<T> = T extends (infer U)[]
    ? U[]
    : T extends object
        ? { [K in keyof T]?: DeepPartial<T[K]> }
        : T
