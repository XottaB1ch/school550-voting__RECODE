import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type RefObject } from "react"

import { cn } from "cn"
import * as echarts from "echarts/core"
import { BarChart } from "echarts/charts"
import { GraphicComponent, GridComponent, MarkLineComponent, TooltipComponent } from "echarts/components"
import { CanvasRenderer } from "echarts/renderers"

import type { TeamItem } from "@/types/api"
import type { ResultOptions } from "./types"

echarts.use([BarChart, GraphicComponent, GridComponent, MarkLineComponent, TooltipComponent, CanvasRenderer])

interface VoteChartProps {
    teams: TeamItem[]
    options: ResultOptions & {
        avg?: boolean
        median?: boolean
        leader?: boolean
        percent?: boolean
    }
    className?: string
    chartRef?: RefObject<echarts.ECharts | null>
}

export function VoteChart({ teams, options, className = "h-[clamp(260px,38vh,480px)]", chartRef }: VoteChartProps) {
    const containerRef = useRef<HTMLDivElement>(null)
    const instanceRef = useRef<echarts.ECharts | null>(null)
    const horizontal = options.orientation === "horizontal"
    useLayoutEffect(() => {
        const instance = echarts.init(containerRef.current!)
        instanceRef.current = instance
        return () => {
            instance.dispose()
            instanceRef.current = null
        }
    }, [instanceRef, horizontal])
    useEffect(() => {
        const element = containerRef.current!,
            chart = instanceRef.current!
        const values = teams.map((t) => t.votesCount).sort((a, b) => a - b)
        const total = values.reduce((a, b) => a + b, 0)
        const mid = Math.floor(values.length / 2)
        const lines = [
            { id: "avg", enabled: options.avg, name: "Среднее", value: total / values.length, color: "#8049ef" },
            {
                id: "median",
                enabled: options.median,
                name: "Медиана",
                value: (values[mid] + values[Math.floor((values.length - 1) / 2)]) / 2,
                color: "#dc427a"
            }
        ]
        function update() {
            const w = element.clientWidth,
                h = element.clientHeight
            const size = Math.max(12, Math.round(Math.min(w / Math.max(34, teams.length * 2.7), h / 17)))
            const linePadding = options.avg || options.median ? 22 : 0
            const stacked = w < 320 && options.avg && options.median
            const axis = {
                type: "category",
                data: teams.map((t) => String(t.teamId)),
                inverse: horizontal,
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: {
                    color: "#1e293b",
                    fontSize: size,
                    fontWeight: 600,
                    interval: 0,
                    rotate: !horizontal && w / teams.length < 33 ? 45 : 0,
                    formatter: (id: string) => teams.find((t) => String(t.teamId) === id)?.teamClass ?? ""
                }
            }
            const value = {
                type: "value",
                minInterval: 1,
                axisLabel: { fontSize: Math.round(size * 0.8), color: "#475569" },
                splitLine: { show: options.grid, lineStyle: { color: "#e2e8f0" } }
            }
            const y = horizontal ? axis : value
            const radius = options.radius
            const color = options.gradient
                ? new echarts.graphic.LinearGradient(0, horizontal ? 0 : 1, horizontal ? 1 : 0, 0, [
                      { offset: 0, color: options.from },
                      { offset: 1, color: options.to }
                  ])
                : options.from
            const easing = options.animation === "none" ? "linear" : options.animation
            chart.setOption({
                animation: options.animation !== "none" && !matchMedia("(prefers-reduced-motion: reduce)").matches,
                animationDuration: options.duration,
                animationDurationUpdate: options.duration,
                animationEasing: easing,
                animationEasingUpdate: easing,
                graphic: lines.map(({ id, name, color, value, enabled }, i) => ({
                    id,
                    type: "text",
                    invisible: !enabled,
                    silent: true,
                    top: stacked ? i * 21 + 2 : 2,
                    left: i && !stacked ? null : 4,
                    right: i && !stacked ? 4 : null,
                    style: {
                        text: name + ": " + value.toLocaleString("ru", { maximumFractionDigits: 2 }),
                        fill: color,
                        font: "600 13px system-ui"
                    }
                })),
                grid: {
                    left: 4,
                    right: horizontal ? size * (options.percent ? 7 : 4) : 6,
                    bottom: 5,
                    containLabel: true,
                    top: size * (options.percent ? 3 : 2) + (stacked ? 42 : linePadding)
                },
                tooltip: {
                    confine: true,
                    renderMode: "richText",
                    padding: Math.round(size * 0.9),
                    borderRadius: 12,
                    formatter: ({ dataIndex }: { dataIndex: number }) => {
                        const t = teams[dataIndex]
                        return (
                            t.teamClass +
                            (w < 340 ? "\n" : " - ") +
                            (w < 340 ? t.teamName.replace(" ", "\n") : t.teamName) +
                            "\nГолосов: " +
                            t.votesCount
                        )
                    }
                },
                xAxis: horizontal ? value : axis,
                yAxis: { ...y, axisLabel: { ...y.axisLabel, show: options.axis } },
                series: [
                    {
                        id: "votes",
                        type: "bar",
                        cursor: "default",
                        barWidth: options.width + "%",
                        label: {
                            show: options.labels || !!options.percent,
                            position: horizontal ? "right" : "top",
                            color: "#0f172a",
                            fontWeight: 600,
                            fontSize: size,
                            valueAnimation: true,
                            formatter: ({ value: v }: { value: number }) =>
                                [
                                    options.labels ? String(v) : "",
                                    options.percent ? (total ? Math.round((v * 100) / total) : 0) + "%" : ""
                                ]
                                    .filter(Boolean)
                                    .join(horizontal ? " " : "\n")
                        },
                        itemStyle: { borderRadius: horizontal ? [0, radius, radius, 0] : [radius, radius, 0, 0] },
                        data: teams.map((t) => ({
                            id: String(t.teamId),
                            name: t.teamClass,
                            value: t.votesCount,
                            itemStyle: {
                                color:
                                    options.leader && t.votesCount > 0 && t.votesCount === values.at(-1)
                                        ? "#f59e0b"
                                        : color
                            }
                        })),
                        markLine: {
                            silent: true,
                            symbol: "none",
                            label: { show: false },
                            data: lines
                                .filter((l) => l.enabled)
                                .map((l) => ({
                                    name: l.name,
                                    [horizontal ? "xAxis" : "yAxis"]: l.value,
                                    lineStyle: { color: l.color, type: "dashed" }
                                }))
                        }
                    }
                ]
            })
        }
        update()
        const observer = new ResizeObserver(() => {
            if (chart.getWidth() === element.clientWidth && chart.getHeight() === element.clientHeight) return
            chart.resize()
            update()
        })
        observer.observe(element)
        return () => observer.disconnect()
    }, [teams, options, instanceRef, horizontal])
    useImperativeHandle(chartRef, () => instanceRef.current!)
    return (
        <div
          ref={containerRef}
          role="img"
          aria-label={teams.map((t) => t.teamClass + " " + t.teamName + ": " + t.votesCount).join("; ")}
          className={cn("min-w-0", className)}
        />
    )
}
