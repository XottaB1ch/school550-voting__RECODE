import { useState } from "react"

import { adminApi } from "@/api/client"
import { useAdmin } from "@/components/pages/Admin/shared/context"
import { read, timeout } from "@/components/pages/Admin/shared/api"

import { Action, Panel, Toggle, AdminInput, AdminSelect, Hint, PanelTitle } from "@/components/pages/Admin/shared/ui"
import { ordered } from "@/components/pages/Results/shared/order"
import { VoteChart } from "@/components/pages/Results/shared/VoteChart"
import { Summary } from "@/components/pages/Results/shared/Summary"

import type { ResultOptions } from "@/components/pages/Results/shared/types"

const toggles = {
    visible: "Показывать результаты",
    summary: "Сводка",
    labels: "Подписи голосов",
    axis: "Ось Y",
    grid: "Сетка",
    gradient: "Градиент"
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
            none: "Без анимации"
        }
    ]
] as const

export default function ResultsSettings() {
    const { settings, overview, run, busy } = useAdmin()
    const [draft, setDraft] = useState<ResultOptions | null>(null)
    const options = draft ?? settings.results
    const list = ordered(
        overview.teams.filter((t) => t.is_shown),
        options.sort
    )
    const url = new URL("/", location.href)
    url.hostname = url.hostname.replace(/^admin\./, "results.")

    function renderPreview() {
        if (!options.visible) return <p>Результаты пока недоступны</p>
        if (!list.length) return <p>Нет активных команд</p>
        return (
            <>
                <VoteChart teams={list} options={options} />
                {options.summary && <Summary teams={list} />}
            </>
        )
    }

    async function onClickSave() {
        if (await run(() => read(adminApi.results.$post({ json: options }, timeout())), "Результаты обновлены")) {
            setDraft(null)
        }
    }

    return (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_310px]">
            <Panel>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <PanelTitle>Предпросмотр Results</PanelTitle>
                    <a
                      href={url.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border px-3 py-2 text-sm"
                    >
                        Открыть Results ↗
                    </a>
                </div>
                {renderPreview()}
            </Panel>
            <Panel>
                <PanelTitle>Для всех зрителей</PanelTitle>
                <Hint className="mb-4 block">До применения изменения видны только в предпросмотре.</Hint>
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
                                <AdminInput
                                  type="color"
                                  value={options[k]}
                                  className="h-12 w-full"
                                  onChange={(e) => setDraft({ ...options, [k]: e.target.value })}
                                />
                            </label>
                        ))}
                    </div>
                    {(
                        [
                            ["width", "Ширина", 20, 90, "%"],
                            ["radius", "Скругление", 0, 24, "px"],
                            ["duration", "Длительность", 100, 2000, "мс"]
                        ] as const
                    ).map(([k, label, min, max, unit]) => (
                        <label key={k} className="grid">
                            {label} · {options[k]} {unit}
                            <AdminInput
                              type="range"
                              value={options[k]}
                              min={min}
                              max={max}
                              step={k === "duration" ? 100 : 1}
                              onChange={(e) => setDraft({ ...options, [k]: +e.target.value })}
                            />
                        </label>
                    ))}
                    {selects.map(([k, label, choices]) => (
                        <label key={k} className="grid gap-2">
                            {label}
                            <AdminSelect
                              value={options[k]}
                              onChange={(e) => setDraft({ ...options, [k]: e.target.value })}
                            >
                                {Object.entries(choices).map(([v, title]) => (
                                    <option key={v} value={v}>
                                        {title}
                                    </option>
                                ))}
                            </AdminSelect>
                        </label>
                    ))}
                    <Action
                      tone="primary"
                      disabled={!draft || busy}
                      onClick={onClickSave}
                    >
                        Применить для всех
                    </Action>
                    <Action onClick={() => setDraft(settings.defaults)}>Вернуть исходные настройки</Action>
                </div>
            </Panel>
        </div>
    )
}
