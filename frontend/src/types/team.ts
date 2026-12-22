export type TEAM = {
    teamId: number
    teamName: string
    teamClass: string
    votesCount: string
}

export const TEAM_EMPTY: TEAM = {
    teamId: -1,
    teamName: "",
    teamClass: "",
    votesCount: ""
}