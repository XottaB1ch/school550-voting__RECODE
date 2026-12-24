import { useState } from "react"
import { adminApi } from "@/api/client"
import { useAdmin } from "../shared/context"
import { read, timeout } from "../shared/api"
import { Action, Confirm, Panel, Status } from "../shared/ui"

export default function Controls() {
    const {
        settings: { voting },
        overview: { teams },
        run,
        busy,
    } = useAdmin()
    const [pending, setPending] = useState<{ title: string, execute: () => Promise<unknown> } | null>(null)
    const title = voting.isActive ? "Остановить голосование" : "Открыть голосование"
    const [reset, setReset] = useState(false)
    const choices = [
        ["Показать все", "show", "all"],
        ["Скрыть все", "hide", "all"],
        ["Только этап 1", "show", "phase1"],
        ["Только этап 2", "show", "phase2"],
    ] as const
    return (
        <div className="grid gap-4">
            <Panel>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2>Голосование</h2>
                    <Status active={voting.isActive} />
                </div>
                <p className="my-4 text-sm text-slate-500">
                    Остановка голосования не скрывает опубликованные результаты.
                </p>
                <Action
                    disabled={busy}
                    tone={voting.isActive ? "danger" : "primary"}
                    onClick={() =>
                        setPending({
                            title,
                            execute: () =>
                                read(
                                    adminApi.voting[":action"].$post(
                                        { param: { action: voting.isActive ? "disable" : "enable" } },
                                        timeout(),
                                    ),
                                ),
                        })
                    }
                >
                    {title}
                </Action>
            </Panel>
            <Panel>
                <h2>Видимость команд</h2>
                <p className="my-4">
                    Сейчас видны:{" "}
                    {teams
                        .filter((t) => t.is_shown)
                        .map((t) => t.teamClass)
                        .join(", ") || "нет команд"}
                </p>
                <div className="flex flex-wrap gap-2">
                    {choices.map(([label, action, target]) => (
                        <Action
                            key={label}
                            disabled={busy}
                            onClick={() =>
                                setPending({
                                    title: label,
                                    execute: () =>
                                        read(
                                            adminApi.team[":action"][":target"].$post(
                                                { param: { action, target } },
                                                timeout(),
                                            ),
                                        ),
                                })
                            }
                        >
                            {label}
                        </Action>
                    ))}
                </div>
                <div className="mt-4 border-t pt-4 text-sm">
                    Этап 1 · ID: {voting.teams.phase1_teams_ids.join(", ")}
                    <br />
                    Этап 2 · ID: {voting.teams.phase2_teams_ids.join(", ")}
                </div>
            </Panel>
            <Panel>
                <h2>Сброс результатов</h2>
                <p className="my-4 text-sm text-slate-500">
                    Обнуляет голоса всех команд, включая скрытые, и явку. Журнал сохраняется.
                </p>
                <Action tone="danger" disabled={busy} onClick={() => setReset(true)}>Очистить голоса</Action>
            </Panel>
            {reset && (
                <Confirm danger title="Очистить все голоса?" onCancel={() => setReset(false)}
                    onAccept={() => {
                        setReset(false)
                        void run(() => read(adminApi.votes.reset.$post({ json: { confirm: true } }, timeout())),
                            "Голоса и явка обнулены")
                    }}>
                    Все результаты будут обнулены без возможности восстановления. В журнале голоса будут
                    отмечены как отменённые. Ученики смогут проголосовать заново.
                    {voting.isActive && " Голосование останется открытым."}
                </Confirm>
            )}
            {pending && (
                <Confirm
                    title={pending.title + "?"}
                    onCancel={() => setPending(null)}
                    onAccept={() => {
                        setPending(null)
                        void run(pending.execute, "Изменения применены")
                    }}
                >
                    {pending.title === title
                        ? "Изменится доступность голосования для учеников."
                        : "Новый набор заменит текущий список видимых команд."}
                </Confirm>
            )}
        </div>
    )
}
