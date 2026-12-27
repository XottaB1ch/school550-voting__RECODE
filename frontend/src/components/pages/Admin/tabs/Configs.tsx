import { useAdmin } from "@/components/pages/Admin/shared/context"
import { adminApi } from "@/api/client"
import { read, timeout } from "@/components/pages/Admin/shared/api"

import { Action, Panel, AdminInput, PanelTitle } from "@/components/pages/Admin/shared/ui"

type ConfigsProps = {
    openResults: () => void
    returnToControls?: () => void
}

export default function Configs({ openResults, returnToControls }: ConfigsProps) {
    const {
        settings: { admin, voting },
        run,
        busy
    } = useAdmin()
    const groups = [
        [
            "Администратор",
            [
                ["session", "Имя сессии", admin.session.name],
                ["life", "Срок сессии, с", admin.session.lifetimeSec, 60],
                ["refresh", "Опрос статистики, мс", admin.intervalsMs.refresh, 1000],
                ["logs", "Опрос журнала, мс", admin.intervalsMs.logsRefresh, 1000],
                ["status", "Проверка статуса, мс", admin.intervalsMs.statusCheck, 1000]
            ]
        ],
        [
            "Голосование",
            [
                ["count", "Номеров на ученика", voting.requiredTeamsCount, 1],
                ["first", "ID команд первого этапа", voting.teams.phase1_teams_ids.join(", ")],
                ["second", "ID команд второго этапа", voting.teams.phase2_teams_ids.join(", ")]
            ]
        ]
    ] as const

    async function onSubmitConfig(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        function value(k: string) {
            return String(data.get(k))
        }
        function ids(k: string) {
            return value(k).split(",").map(Number)
        }
        const json = {
            admin: {
                session: { name: value("session"), lifetimeSec: +value("life") },
                intervalsMs: {
                    refresh: +value("refresh"),
                    logsRefresh: +value("logs"),
                    statusCheck: +value("status")
                }
            },
            voting: {
                requiredTeamsCount: +value("count"),
                teams: { phase1_teams_ids: ids("first"), phase2_teams_ids: ids("second") }
            }
        }
        const saved = await run(() => read(adminApi.config.$post({ json }, timeout())), "Настройки сохранены")
        if (saved) {
            returnToControls?.()
        }
    }

    return (
        <form className="grid gap-4" onSubmit={onSubmitConfig}>
            {groups.map(([title, fields]) => (
                <Panel key={title}>
                    <PanelTitle>{title}</PanelTitle>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        {fields.map(([name, label, value, min]) => (
                            <label key={name} className="grid gap-2 text-sm">
                                {label}
                                <AdminInput
                                  name={name}
                                  type={min ? "number" : "text"}
                                  defaultValue={value}
                                  min={min}
                                  autoFocus={!!returnToControls && name === "count"}
                                  required
                                />
                            </label>
                        ))}
                    </div>
                </Panel>
            ))}
            <Panel className="flex flex-wrap items-center justify-between gap-2">
                <PanelTitle>Результаты</PanelTitle>
                <Action onClick={openResults}>Перейти к настройкам →</Action>
            </Panel>
            <div className="flex flex-wrap gap-2">
                <Action
                  type="submit"
                  tone="primary"
                  disabled={busy}
                >
                    Сохранить настройки
                </Action>
                {returnToControls ? (
                    <Action disabled={busy} onClick={returnToControls}>
                        Назад без сохранения
                    </Action>
                ) : (
                    <Action type="reset">Отменить изменения</Action>
                )}
            </div>
        </form>
    )
}
