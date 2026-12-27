import { cn } from "cn"
import type { TeamItem } from "@/types/api"

type SummaryProps = {
    teams: TeamItem[]
    className?: string
}

export function Summary({ teams, className = "mt-4 border-t pt-4" }: SummaryProps) {
    const totalVotes = teams.reduce((sum, t) => sum + t.votesCount, 0)
    return (
        <section className={className}>
            <table
              className={cn(
                "w-full table-fixed text-center text-slate-700 [&_th]:py-[0.55em]",
                "[@media(max-height:650px)]:[&_th]:py-[0.14em]"
              )}
            >
                <caption
                  className={cn(
                    "pb-[0.7em] text-[1.25em] font-bold tracking-tight text-slate-900",
                    "[@media(max-height:650px)]:pb-[0.3em]"
                  )}
                >
                    Сводка
                </caption>
                <thead className="bg-blue-50 text-[0.9em] text-blue-700">
                    <tr>
                        <th scope="col" className="rounded-l-xl">
                            Номер
                        </th>
                        <th scope="col">Голоса</th>
                        <th scope="col" className="rounded-r-xl">
                            Доля
                        </th>
                    </tr>
                </thead>
                <tbody className="tabular-nums">
                    {teams.map((team) => (
                        <tr key={team.teamId} className="border-b border-slate-100 last:border-0">
                            <th scope="row" className="font-semibold text-slate-900">
                                {team.teamClass}
                            </th>
                            <td>{team.votesCount}</td>
                            <td>{totalVotes ? Math.round((team.votesCount * 100) / totalVotes) : 0}%</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </section>
    )
}
