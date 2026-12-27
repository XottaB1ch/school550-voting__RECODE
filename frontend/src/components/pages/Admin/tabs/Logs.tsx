import { useState } from "react"

import { useQuery } from "@tanstack/react-query"

import { adminApi } from "@/api/client"
import { useAdmin } from "@/components/pages/Admin/shared/context"
import { read, timeout } from "@/components/pages/Admin/shared/api"

import {
    Action,
    Confirm,
    Panel,
    Refresh,
    Toggle,
    AdminSelect,
    Hint,
    PanelTitle
} from "@/components/pages/Admin/shared/ui"

import type { LogsResponse } from "@/types/api"

type LogEntry = Extract<LogsResponse, { items: unknown }>["items"][number]

type LogsProps = {
    auto: boolean
    setAuto: (v: boolean) => void
}

export default function Logs({ auto, setAuto }: LogsProps) {
    const { run, busy, online, settings } = useAdmin()
    const [offset, setOffset] = useState(0)
    const [limit, setLimit] = useState(10)
    const [isClearOpen, setClearOpen] = useState(false)
    const [pendingCancellation, setPendingCancellation] = useState<{
        id: number
        teams: string
        student: boolean
    } | null>(null)
    const query = useQuery({
        queryKey: ["logs", offset, limit],
        queryFn: () => read(adminApi.logs.$get({ query: { offset: String(offset), limit: String(limit) } }, timeout())),
        refetchInterval: auto && !online ? settings.admin.intervalsMs.logsRefresh : false
    })
    const total = query.data?.pagination.total ?? 0

    function onAcceptClear() {
        setClearOpen(false)
        void run(
            () => read(adminApi.logs.clear.$post({ json: { confirm: true } }, timeout())),
            "Журнал очищен. Голоса сохранены"
        ).then((ok) => {
            if (ok) {
                setOffset(0)
            }
        })
    }

    function onAcceptCancel() {
        if (!pendingCancellation) return

        setPendingCancellation(null)
        void run(
            () => read(adminApi.logs.cancel.$post({ json: { logId: pendingCancellation.id } }, timeout())),
            "Голос отменён"
        )
    }

    function onChangeLimit(e: React.ChangeEvent<HTMLSelectElement>) {
        setOffset(0)
        setLimit(+e.target.value)
    }

    function onClickCancel(log: LogEntry) {
        setPendingCancellation({
            id: log.logId,
            teams: log.chosenTeams.map((t) => t.teamClass).join(", "),
            student: log.votedStudentId !== null
        })
    }

    function onChangeAuto(v: boolean) {
        setAuto(v)
        if (v) {
            void query.refetch()
        }
    }

    return (
        <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <PanelTitle>Журнал голосования</PanelTitle>
                <Toggle
                  label="Автообновление"
                  checked={auto}
                  onChange={onChangeAuto}
                />
                <Refresh refresh={() => query.refetch()} busy={query.isFetching} />
                <Action
                  tone="danger"
                  disabled={busy || !total}
                  onClick={() => setClearOpen(true)}
                >
                    Очистить журнал
                </Action>
            </div>
            {query.isError && <p role="alert">Не удалось загрузить журнал.</p>}
            {query.isPending ? (
                <p>Загружаем записи…</p>
            ) : (
                query.data && (
                    <>
                        <Hint>Обновлено в {new Date(query.dataUpdatedAt).toLocaleTimeString("ru")}</Hint>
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
                                            "Голос"
                                        ].map((t) => (
                                            <th key={t}>{t}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {query.data.items.map((log) => {
                                        const s = log.votedStudent
                                        return (
                                            <tr key={log.logId} className="border-b">
                                                <td>{log.logId}</td>
                                                <td>{log.votedStudentId ?? "-"}</td>
                                                <td>
                                                    {s
                                                        ? [s.familyName, s.primaryName, s.secondaryName].join(" ")
                                                        : log.manualVoterName}
                                                    {log.viaAdmin && (
                                                        <Hint className="block">Через администратора</Hint>
                                                    )}
                                                </td>
                                                <td>{s?.studentClass ?? "-"}</td>
                                                <td>{log.chosenTeams.map((t) => t.teamClass).join(", ")}</td>
                                                <td>{log.ipAddress}</td>
                                                <td>
                                                    {new Date(log.createdAt).toLocaleString("ru", {
                                                        timeZone: "Europe/Moscow"
                                                    })}
                                                </td>
                                                <td>
                                                    {log.cancelledAt ? (
                                                        <span className="text-slate-500">Отменён</span>
                                                    ) : (
                                                        <Action
                                                          tone="danger"
                                                          disabled={busy}
                                                          onClick={() => onClickCancel(log)}
                                                        >
                                                            Отменить голос
                                                        </Action>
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
                    <AdminSelect value={limit} onChange={onChangeLimit}>
                        {[10, 20, 50].map((n) => (
                            <option key={n}>{n}</option>
                        ))}
                    </AdminSelect>
                </label>
                <Action disabled={!offset} onClick={() => setOffset(Math.max(0, offset - limit))}>
                    ← Назад
                </Action>
                {offset < total ? offset + 1 : 0}-{Math.min(offset + limit, total)} из {total}
                <Action disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>
                    Далее →
                </Action>
            </div>
            {pendingCancellation && (
                <Confirm
                  title={`Отменить голос №${pendingCancellation.id}?`}
                  danger
                  onCancel={() => setPendingCancellation(null)}
                  onAccept={onAcceptCancel}
                >
                    С каждой выбранной команды ({pendingCancellation.teams}) будет снят один голос.{" "}
                    {pendingCancellation.student ? "Ученик сможет проголосовать заново." : "Явка не изменится."}
                </Confirm>
            )}
            {isClearOpen && (
                <Confirm
                  title="Очистить журнал?"
                  danger
                  onCancel={() => setClearOpen(false)}
                  onAccept={onAcceptClear}
                >
                    Все записи будут удалены без возможности восстановления. Голоса и отметки об участии учеников
                    сохранятся.
                </Confirm>
            )}
        </Panel>
    )
}
