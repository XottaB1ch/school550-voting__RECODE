import type { TeamItem } from "./api"

export type Team = TeamItem

export const TEAM_EMPTY: Team = {
    teamId: -1,
    teamName: "",
    teamClass: "",
    votesCount: 0
}
