import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { adminApi } from "@/api/client"
import { useAdmin } from "../shared/context"
import { read, timeout } from "../shared/api"
import { Action, Confirm, Panel, Refresh, Toggle } from "../shared/ui"

export default function Logs({ auto, setAuto }: { auto: boolean, setAuto: (v: boolean) => void }) {
    const { run, busy, online, settings } = useAdmin()
    const [offset, setOffset] = useState(0)
    const [limit, setLimit] = useState(10)
    const [confirm, setConfirm] = useState(false)
    const [cancel, setCancel] = useState<{ id: number, teams: string, student: boolean } | null>(null)
    const query = useQuery({
        queryKey: ["logs", offset, limit],
        queryFn: () =>
            read(
                adminApi.logs.$get({ query: { offset: String(offset), limit: String(limit) } }, timeout()),
            ),
        refetchInterval: auto && !online ? settings.admin.intervalsMs.logsRefresh : false,
    })
    const total = query.data?.pagination.total ?? 0
    return (
        <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2>Журнал голосования</h2>
                <Toggle
                    label="Автообновление"
                    checked={auto}
                    onChange={(v) => {
                        setAuto(v)
                        if (v) void query.refetch()
                    }}
                />
                <Refresh busy={query.isFetching} refresh={() => query.refetch()} />
                <Action tone="danger" disabled={busy || !total} onClick={() => setConfirm(true)}>
                    Очистить журнал
                </Action>
            </div>
            {query.isError && <p role="alert">Не удалось загрузить журнал.</p>}
            {query.isPending ? (
                <p>Загружаем записи…</p>
            ) : (
                query.data && (
                    <>
                        <small>Обновлено в {new Date(query.dataUpdatedAt).toLocaleTimeString("ru")}</small>
                        <div className="mt-4 overflow-auto">
                            <table className="w-full text-left text-sm whitespace-nowrap [&_td]:p-3 [&_th]:p-3">
                                <thead className="bg-blue-50 text-blue-800">
                                    <tr>
                                        {[
                                            "ID",
                                            "ID ученика",
                                            "Ученик / автор",
                                            "Класс",
                                            "Команды",
                                            "IP-адрес",
                                            "Дата и время",
                                            "Голос",
                                        ].map((t) => (
                                            <th key={t}>{t}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {query.data.items.map((log) => {
                                        const s = log.votedStudent
                                        return (
                                            <tr className="border-b" key={log.logId}>
                                                <td>{log.logId}</td>
                                                <td>{log.votedStudentId ?? "—"}</td>
                                                <td>
                                                    {s
                                                        ? [s.familyName, s.primaryName, s.secondaryName].join(" ")
                                                        : log.manualVoterName}
                                                    {log.viaAdmin && (
                                                        <small className="block">Через администратора</small>
                                                    )}
                                                </td>
                                                <td>{s?.studentClass ?? "—"}</td>
                                                <td>{log.chosenTeams.map((t) => t.teamClass).join(", ")}</td>
                                                <td>{log.ipAddress}</td>
                                                <td>
                                                    {new Date(log.createdAt).toLocaleString("ru", {
                                                        timeZone: "Europe/Moscow",
                                                    })}
                                                </td>
                                                <td>
                                                    {log.cancelledAt ? (
                                                        <span className="text-slate-500">Отменён</span>
                                                    ) : (
                                                        <Action tone="danger" disabled={busy} onClick={() => setCancel({
                                                            id: log.logId,
                                                            teams: log.chosenTeams.map(t => t.teamClass).join(", "),
                                                            student: log.votedStudentId !== null,
                                                        })}>Отменить голос</Action>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                        {!query.data.items.length && <p>Записей пока нет</p>}
                    </>
                )
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <label>
                    На странице{" "}
                    <select
                        value={limit}
                        onChange={(e) => {
                            setOffset(0)
                            setLimit(+e.target.value)
                        }}
                    >
                        {[10, 20, 50].map((n) => (
                            <option key={n}>{n}</option>
                        ))}
                    </select>
                </label>
                <Action disabled={!offset} onClick={() => setOffset(Math.max(0, offset - limit))}>
                    ← Назад
                </Action>
                {offset < total ? offset + 1 : 0}–{Math.min(offset + limit, total)} из {total}
                <Action disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>
                    Далее →
                </Action>
            </div>
            {cancel && (
                <Confirm danger title={`Отменить голос №${cancel.id}?`} onCancel={() => setCancel(null)}
                    onAccept={() => {
                        setCancel(null)
                        void run(() => read(adminApi.logs.cancel.$post({ json: { logId: cancel.id } }, timeout())),
                            "Голос отменён")
                    }}>
                    С каждой выбранной команды ({cancel.teams}) будет снят один голос.{" "}
                    {cancel.student ? "Ученик сможет проголосовать заново." : "Явка не изменится."}
                </Confirm>
            )}
            {confirm && (
                <Confirm
                    danger
                    title="Очистить журнал?"
                    onCancel={() => setConfirm(false)}
                    onAccept={() => {
                        setConfirm(false)
                        void run(
                            () => read(adminApi.logs.clear.$post({ json: { confirm: true } }, timeout())),
                            "Журнал очищен. Голоса сохранены",
                        ).then((ok) => {
                            if (ok) setOffset(0)
                        })
                    }}
                >
                    Все записи будут удалены без возможности восстановления. Голоса и отметки об участии учеников
                    сохранятся.
                </Confirm>
            )}
        </Panel>
    )
}
