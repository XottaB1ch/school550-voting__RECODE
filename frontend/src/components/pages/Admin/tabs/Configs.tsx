import { useAdmin } from "../shared/context"
import { adminApi } from "@/api/client"
import { read, timeout } from "../shared/api"
import { Action, Panel } from "../shared/ui"

export default function Configs({ openResults }: { openResults: () => void }) {
    const {
        settings: { admin, voting },
        run,
        busy,
    } = useAdmin()
    const groups = [
        [
            "Администратор",
            [
                ["session", "Имя сессии", admin.session.name],
                ["life", "Срок сессии, с", admin.session.lifetimeSec, 60],
                ["refresh", "Опрос статистики, мс", admin.intervalsMs.refresh, 1000],
                ["logs", "Опрос журнала, мс", admin.intervalsMs.logsRefresh, 1000],
                ["status", "Проверка статуса, мс", admin.intervalsMs.statusCheck, 1000],
            ],
        ],
        [
            "Голосование",
            [
                ["count", "Номеров на ученика", voting.requiredTeamsCount, 1],
                ["first", "ID команд первого этапа", voting.teams.phase1_teams_ids.join(", ")],
                ["second", "ID команд второго этапа", voting.teams.phase2_teams_ids.join(", ")],
            ],
        ],
    ] as const
    return (
        <form
            className="grid gap-4"
            onSubmit={(e) => {
                e.preventDefault()
                const data = new FormData(e.currentTarget)
                const value = (k: string) => String(data.get(k))
                const ids = (k: string) => value(k).split(",").map(Number)
                const json = {
                    admin: {
                        session: { name: value("session"), lifetimeSec: +value("life") },
                        intervalsMs: {
                            refresh: +value("refresh"),
                            logsRefresh: +value("logs"),
                            statusCheck: +value("status"),
                        },
                    },
                    voting: {
                        requiredTeamsCount: +value("count"),
                        teams: { phase1_teams_ids: ids("first"), phase2_teams_ids: ids("second") },
                    },
                }
                void run(() => read(adminApi.config.$post({ json }, timeout())), "Настройки сохранены")
            }}
        >
            {groups.map(([title, fields]) => (
                <Panel key={title}>
                    <h2>{title}</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        {fields.map(([name, label, value, min]) => (
                            <label key={name} className="grid gap-2 text-sm">
                                {label}
                                <input
                                    required
                                    name={name}
                                    type={min ? "number" : "text"}
                                    min={min}
                                    defaultValue={value}
                                />
                            </label>
                        ))}
                    </div>
                </Panel>
            ))}
            <Panel className="flex flex-wrap items-center justify-between gap-2">
                <h2>Результаты</h2>
                <Action onClick={openResults}>Перейти к настройкам →</Action>
            </Panel>
            <div className="flex flex-wrap gap-2">
                <Action tone="primary" type="submit" disabled={busy}>
                    Сохранить настройки
                </Action>
                <Action type="reset">Отменить изменения</Action>
            </div>
        </form>
    )
}
