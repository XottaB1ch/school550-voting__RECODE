import type { TeamItem } from "@/types/api"
import type { ResultOptions } from "@/components/results/types"

export function ordered(teams: TeamItem[], sort: ResultOptions["sort"]) {
    return teams.toSorted((a, b) =>
        sort === "program"
            ? a.teamId - b.teamId
            : (a.votesCount - b.votesCount) * (sort === "desc" ? -1 : 1) ||
              a.teamClass.localeCompare(b.teamClass, "ru", { numeric: true }) ||
              a.teamId - b.teamId,
    )
}
