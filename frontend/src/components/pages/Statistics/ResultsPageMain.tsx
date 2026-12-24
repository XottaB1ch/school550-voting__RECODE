import { useEffect, useRef } from "react"
import * as echarts from "echarts/core"
import { BarChart } from "echarts/charts"
import { GridComponent, TooltipComponent } from "echarts/components"
import { CanvasRenderer } from "echarts/renderers"
import { QueryClient, useQuery } from "@tanstack/react-query"
import { publicApi } from "@/api/client"
import type { TeamItem } from "@/types/api"
import { Button } from "@/components/ui/button"

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])

const queryClient = new QueryClient()

async function loadResults(signal: AbortSignal) {
    const response = await publicApi.teams.$get({}, {
        init: { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]) }
    })
    if (!response.ok) throw new Error("RESULTS_LOAD_FAILED")
    const teams = await response.json()
    return teams.sort((a, b) =>
        b.votesCount - a.votesCount ||
        a.teamClass.localeCompare(b.teamClass, "ru", { numeric: true }) ||
        a.teamId - b.teamId
    )
}
const animation = {
    animationDuration: 1000,
    animationDurationUpdate: 1000,
    animationEasing: "exponentialOut",
    animationEasingUpdate: "exponentialOut"
} as const

function chartSizing(width: number, height: number) {
    const size = Math.max(14, Math.round(Math.min(width / 34, height / 17)))
    const tooltipSize = Math.round(size * 1.2) + 4
    return {
        tooltip: {
            padding: Math.round(tooltipSize * 0.8),
            borderRadius: 12,
            textStyle: { fontSize: tooltipSize, fontWeight: 600, lineHeight: Math.round(tooltipSize * 1.5) }
        },
        grid: { left: 4, right: 4, top: size * 2, bottom: 4, containLabel: true },
        xAxis: { axisLabel: { fontSize: size, margin: Math.round(size * 0.7) } },
        yAxis: { axisLabel: { fontSize: Math.round(size * 0.8), color: "#475569" } },
        series: [{ label: { fontSize: size, color: "#0f172a" } }]
    }
}

function Results({ teams }: { teams: TeamItem[] }) {
    const element = useRef<HTMLDivElement>(null)
    const totalVotes = teams.reduce((sum, team) => sum + team.votesCount, 0)

    useEffect(() => {
        const node = element.current!
        const chart = echarts.init(node)
        chart.setOption({
            ...animation,
            animation: !matchMedia("(prefers-reduced-motion: reduce)").matches,
            tooltip: {
                confine: true,
                renderMode: "richText",
                formatter: ({ dataIndex }: { dataIndex: number }) => {
                    const team = teams[dataIndex]
                    const separator = node.clientWidth < 340 ? "\n" : " - "
                    const name = node.clientWidth < 340 ? team.teamName.replace(" ", "\n") : team.teamName
                    return team.teamClass + separator + name + "\nГолосов: " + team.votesCount
                }
            },
            xAxis: {
                ...animation,
                type: "category",
                data: teams.map(team => String(team.teamId)),
                axisTick: { show: false },
                axisLine: { show: false },
                axisLabel: {
                    interval: 0, color: "#1e293b", fontWeight: 600,
                    formatter: (_: string, index: number) => teams[index].teamClass
                }
            },
            yAxis: {
                type: "value",
                minInterval: 1,
                splitLine: { show: true, lineStyle: { color: "#e2e8f0" } }
            },
            series: [{
                type: "bar",
                realtimeSort: true,
                cursor: "default",
                barWidth: "50%",
                label: { show: true, position: "top", fontWeight: 600, valueAnimation: true },
                itemStyle: {
                    borderRadius: [8, 8, 0, 0],
                    color: new echarts.graphic.LinearGradient(0, 1, 0, 0, [
                        { offset: 0, color: "rgb(8, 145, 178)" },
                        { offset: 1, color: "rgb(103, 232, 249)" }
                    ])
                },
                data: teams.map(team => team.votesCount)
            }]
        })
        const observer = new ResizeObserver(() => {
            chart.resize()
            chart.setOption(chartSizing(node.clientWidth, node.clientHeight))
        })
        observer.observe(node)
        return () => {
            observer.disconnect()
            chart.dispose()
        }
    }, [teams])

    return (
        <>
            <div ref={element} className="min-w-0 h-[clamp(12rem,39dvh,70vw)] portrait:[@media(max-height:650px)]:h-[29dvh] sm:landscape:h-[max(14rem,67dvh)]" role="img"
                aria-label={teams.map(team => team.teamClass + " " + team.teamName + ": " + team.votesCount).join("; ")} />
            <section className="border-t border-slate-200 pt-(--gap) sm:landscape:self-center sm:landscape:border-t-0 sm:landscape:border-l sm:landscape:pt-0 sm:landscape:pl-(--gap)">
                <table className="w-full table-fixed text-center text-slate-700 [&_th]:py-[0.55em] [@media(max-height:650px)]:[&_th]:py-[0.14em]">
                    <caption className="pb-[0.7em] text-[1.25em] font-bold tracking-tight text-slate-900 [@media(max-height:650px)]:pb-[0.3em]">Сводка</caption>
                    <thead className="bg-blue-50 text-[0.9em] text-blue-700">
                        <tr>
                            <th scope="col" className="rounded-l-xl">Номер</th>
                            <th scope="col">Голоса</th>
                            <th scope="col" className="rounded-r-xl">Доля</th>
                        </tr>
                    </thead>
                    <tbody className="tabular-nums">
                        {teams.map(team => (
                            <tr key={team.teamId} className="border-b border-slate-100 last:border-0">
                                <th scope="row" className="font-semibold text-slate-900">{team.teamClass}</th>
                                <td>{team.votesCount}</td>
                                <td>{totalVotes ? Math.round(team.votesCount * 100 / totalVotes) : 0}%</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </section>
        </>
    )
}

export default function ResultsPageMain() {
    const { data: teams, isPending, isError, refetch } = useQuery({
        queryKey: ["results"],
        queryFn: ({ signal }) => loadResults(signal),
        retry: false,
        refetchOnWindowFocus: false
    }, queryClient)

    return (
        <main className="mx-auto grid w-[min(calc(100vw-2rem),94vw,190dvh)] max-w-full grid-cols-1 gap-(--gap)
            rounded-3xl bg-white p-[clamp(0.75rem,3vmin,5rem)] text-[clamp(0.875rem,1.65vw,3.5rem)] shadow-xl
            [--gap:clamp(1rem,2vmin,4rem)] portrait:[@media(max-height:650px)]:[--gap:0.75rem]
            sm:landscape:grid-cols-[minmax(0,1fr)_max(15rem,34%)] sm:landscape:text-[clamp(0.875rem,min(1.65vw,3dvh),3.5rem)]">
            <h1 className="col-span-full text-center text-[clamp(1.25rem,3vw,7rem)] leading-[1.2] font-bold tracking-tight text-slate-900
                sm:landscape:text-[clamp(1.25rem,min(3vw,5dvh),7rem)]">
                Результаты голосования
            </h1>
            {isPending ? (
                <p className="col-span-full text-center" role="status">Загружаем результаты…</p>
            ) : isError || !teams.length ? (
                <div className="col-span-full space-y-4 text-center">
                    <p role={isError ? "alert" : "status"}>
                        {isError ? "Не удалось загрузить результаты." : "Пока нет команд для отображения."}
                    </p>
                    <Button onClick={() => refetch()}>{isError ? "Повторить" : "Обновить"}</Button>
                </div>
            ) : <Results teams={teams} />}
        </main>
    )
}
