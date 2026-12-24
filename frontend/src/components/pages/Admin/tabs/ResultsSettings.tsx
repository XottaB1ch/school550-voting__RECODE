import { useState } from "react"
import { adminApi } from "@/api/client"
import { useAdmin } from "../shared/context"
import { read, timeout } from "../shared/api"
import type { ResultOptions } from "@/components/results/types"
import { Action, Panel, Toggle } from "../shared/ui"
import { ordered } from "@/components/results/order"
import VoteChart from "@/components/results/VoteChart"
import Summary from "@/components/results/Summary"

const toggles = {
    visible: "Показывать результаты",
    summary: "Сводка",
    labels: "Подписи голосов",
    axis: "Ось Y",
    grid: "Сетка",
    gradient: "Градиент",
}
const selects = [
    ["orientation", "Ориентация", { vertical: "Столбцы", horizontal: "Полосы" }],
    ["sort", "Сортировка", { desc: "По убыванию", asc: "По возрастанию", program: "По программе" }],
    [
        "animation",
        "Анимация",
        {
            exponentialOut: "Резкая",
            elasticOut: "Пружина",
            bounceOut: "Отскок",
            backOut: "С откатом",
            cubicInOut: "Плавная",
            linear: "Равномерная",
            none: "Без анимации",
        },
    ],
] as const

export default function ResultsSettings() {
    const { settings, overview, run, busy } = useAdmin()
    const [draft, setDraft] = useState<ResultOptions | null>(null)
    const options = draft ?? settings.results
    const list = ordered(
        overview.teams.filter((t) => t.is_shown),
        options.sort,
    )
    const url = new URL("/", location.href)
    url.hostname = url.hostname.replace(/^admin\./, "results.")
    return (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_310px]">
            <Panel>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2>Предпросмотр Results</h2>
                    <a
                        className="rounded-xl border px-3 py-2 text-sm"
                        href={url.href}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Открыть Results ↗
                    </a>
                </div>
                {!options.visible ? (
                    <p>Результаты пока недоступны</p>
                ) : !list.length ? (
                    <p>Нет активных команд</p>
                ) : (
                    <>
                        <VoteChart teams={list} options={options} />
                        {options.summary && <Summary teams={list} />}
                    </>
                )}
            </Panel>
            <Panel>
                <h2>Для всех зрителей</h2>
                <small className="mb-4 block">До применения изменения видны только в предпросмотре.</small>
                {(Object.keys(toggles) as (keyof typeof toggles)[]).map((k) => (
                    <Toggle
                        key={k}
                        label={toggles[k]}
                        checked={options[k]}
                        onChange={(v) => setDraft({ ...options, [k]: v })}
                    />
                ))}
                <div className="mt-4 grid gap-4 text-sm">
                    <div className="grid grid-cols-2 gap-3">
                        {(["from", "to"] as const).map((k) => (
                            <label key={k}>
                                {k === "from" ? "Начало" : "Конец"}
                                <input
                                    type="color"
                                    className="h-12 w-full"
                                    value={options[k]}
                                    onChange={(e) => setDraft({ ...options, [k]: e.target.value })}
                                />
                            </label>
                        ))}
                    </div>
                    {(
                        [
                            ["width", "Ширина", 20, 90, "%"],
                            ["radius", "Скругление", 0, 24, "px"],
                            ["duration", "Длительность", 100, 2000, "мс"],
                        ] as const
                    ).map(([k, label, min, max, unit]) => (
                        <label className="grid" key={k}>
                            {label} · {options[k]} {unit}
                            <input
                                type="range"
                                min={min}
                                max={max}
                                step={k === "duration" ? 100 : 1}
                                value={options[k]}
                                onChange={(e) => setDraft({ ...options, [k]: +e.target.value })}
                            />
                        </label>
                    ))}
                    {selects.map(([k, label, choices]) => (
                        <label className="grid gap-2" key={k}>
                            {label}
                            <select
                                value={options[k]}
                                onChange={(e) => setDraft({ ...options, [k]: e.target.value })}
                            >
                                {Object.entries(choices).map(([v, title]) => (
                                    <option key={v} value={v}>
                                        {title}
                                    </option>
                                ))}
                            </select>
                        </label>
                    ))}
                    <Action
                        tone="primary"
                        disabled={!draft || busy}
                        onClick={async () => {
                            if (
                                await run(
                                    () => read(adminApi.results.$post({ json: options }, timeout())),
                                    "Результаты обновлены",
                                )
                            )
                                setDraft(null)
                        }}
                    >
                        Применить для всех
                    </Action>
                    <Action onClick={() => setDraft(settings.defaults)}>Вернуть исходные настройки</Action>
                </div>
            </Panel>
        </div>
    )
}
