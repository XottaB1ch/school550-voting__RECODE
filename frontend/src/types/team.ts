import type { TeamItem } from "./api"

export type TEAM = TeamItem

export const TEAM_EMPTY: TEAM = {
    teamId: -1,
    teamName: "",
    teamClass: "",
    votesCount: 0
}