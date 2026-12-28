import { useRef, useState } from "react"

import { cn } from "cn"
import type { ECharts } from "echarts/core"
import { UserRound, CircleCheck, Users, Clock, Maximize, Minimize } from "lucide-react"

import { useAdmin } from "@/components/pages/Admin/shared/context"

import { Action, Panel, Refresh, Status, Toggle, Hint, PanelTitle } from "@/components/pages/Admin/shared/ui"
import { VoteChart } from "@/components/pages/Results/shared/VoteChart"
import { ordered } from "@/components/pages/Results/shared/order"

const switches = {
    avg: "Среднее число голосов",
    median: "Медиана",
    leader: "Выделить лидера",
    percent: "Доля в процентах",
    labels: "Подписи голосов",
    axis: "Ось Y"
}
const keys = Object.keys(switches) as (keyof typeof switches)[]

type OverviewProps = {
    auto: boolean
    setAuto: (v: boolean) => void
    refresh: () => void
    fetching: boolean
    updated: number
}

export default function Overview({ auto, setAuto, refresh, fetching, updated }: OverviewProps) {
    const [isFullScreen, setIsFullScreen] = useState<boolean>(false)
    const {
        overview: { total, voted, teams },
        settings
    } = useAdmin()
    const [local, setLocal] = useState(() => {
        const initial = {
            avg: false,
            median: false,
            leader: false,
            percent: false,
            labels: settings.results.labels,
            axis: settings.results.axis
        }
        for (const key of keys) {
            const saved = localStorage.getItem("chart." + key)
            if (saved !== null) {
                initial[key] = saved === "true"
            }
        }
        return initial
    })

    const chartRef = useRef<ECharts | null>(null)
    const areaRef = useRef<HTMLDivElement>(null)

    const list = ordered(
        teams.filter((t) => t.is_shown),
        settings.results.sort
    )
    const stats = [
        ["Всего учеников", total, UserRound, "text-blue-600 bg-blue-50"],
        ["Проголосовали", voted, CircleCheck, "text-emerald-600 bg-emerald-50"],
        ["Осталось", total - voted, Clock, "text-amber-600 bg-amber-50"],
        ["Активных команд", list.length, Users, "text-violet-600 bg-violet-50"]
    ] as const

    function onClickDownload(type: "jpeg" | "png") {
        if (!chartRef.current) return
        const link = document.createElement("a")
        link.download = "results." + (type === "jpeg" ? "jpg" : "png")
        link.href = chartRef.current.getDataURL({ type, pixelRatio: 2, backgroundColor: "#fff" })
        link.click()
    }

    function onChangeAuto(v: boolean) {
        setAuto(v)
        if (v) {
            refresh()
        }
    }

    function onChangeChart(k: keyof typeof switches, v: boolean) {
        localStorage.setItem("chart." + k, String(v))
        setLocal({ ...local, [k]: v })
    }

    function onClickFullscreen() {
        document.fullscreenElement ? setIsFullScreen(false) : setIsFullScreen(true)
        return document.fullscreenElement ? document.exitFullscreen() : areaRef.current?.requestFullscreen()
    }

    return (
        <>
            <div className="mb-5 grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
                {stats.map(([label, count, Icon, color]) => (
                    <div
                      key={label}
                      className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 p-3 xl:gap-4 xl:p-5"
                    >
                        <span className={cn("grid size-8 place-items-center rounded-xl xl:size-12", color)}>
                            <Icon className="size-5 xl:size-6" />
                        </span>
                        <div>
                            <b className="text-2xl tabular-nums xl:text-3xl">{count}</b>
                            <Hint className="block">{label}</Hint>
                        </div>
                    </div>
                ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_290px]">
                <div
                  ref={areaRef}
                  className={cn(
                    "flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4",
                    "fullscreen:rounded-none xl:p-5"
                  )}
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <PanelTitle>Голоса по командам</PanelTitle>
                        <Status active={settings.voting.isActive} />
                    </div>
                    {list.length ? (
                        <VoteChart
                          chartRef={chartRef}
                          teams={list}
                          options={{ ...settings.results, ...local }}
                          className="h-[clamp(250px,38vh,480px)] grow"
                        />
                    ) : (
                        <p>Нет активных команд</p>
                    )}
                    <div className="flex flex-wrap gap-2 border-t pt-4">
                        <Refresh refresh={refresh} busy={fetching} />
                        <Action onClick={onClickFullscreen}>
                            {isFullScreen ? <Minimize /> : <Maximize />}
                            {isFullScreen ? "Свернуть" : "На весь экран"}
                        </Action>
                        <Action
                          disabled={!list.length}
                          className="sm:ml-auto"
                          onClick={() => onClickDownload("jpeg")}
                        >
                            JPG
                        </Action>
                        <Action disabled={!list.length} onClick={() => onClickDownload("png")}>
                            PNG
                        </Action>
                    </div>
                </div>
                <Panel>
                    <PanelTitle>Вид диаграммы</PanelTitle>
                    <Hint className="mb-4 block">Только для администратора</Hint>
                    {keys.map((k) => (
                        <Toggle
                          key={k}
                          label={switches[k]}
                          checked={local[k]}
                          onChange={(v) => onChangeChart(k, v)}
                        />
                    ))}
                    <div className="mt-4 border-t pt-3">
                        <Toggle
                          label="Автообновление"
                          checked={auto}
                          onChange={onChangeAuto}
                        />
                        <Hint>Обновлено в {new Date(updated).toLocaleTimeString("ru")}</Hint>
                    </div>
                </Panel>
            </div>
        </>
    )
}
