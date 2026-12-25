import { useEffect, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { LayoutDashboard, ClipboardList, PencilLine, SlidersHorizontal, ChartColumn, Braces } from "lucide-react"
import { useEvents } from "@/api/useEvents"
import { getOverview, errorText, type Settings } from "./shared/api"
import { Context } from "./shared/context"
import { Action } from "./shared/ui"
import Overview from "./tabs/Overview"
import Logs from "./tabs/Logs"
import Manual from "./tabs/Manual"
import Controls from "./tabs/Controls"
import ResultsSettings from "./tabs/ResultsSettings"
import Configs from "./tabs/Configs"
import Banners from "./tabs/Banners"
import { Images, LogOut } from "lucide-react"

const tabs = [
    ["Обзор", LayoutDashboard, Overview],
    ["Журнал", ClipboardList, Logs],
    ["Ручной голос", PencilLine, Manual],
    ["Управление", SlidersHorizontal, Controls],
    ["Результаты", ChartColumn, ResultsSettings],
    ["Реклама", Images, Banners],
    ["Конфиги", Braces, Configs],
] as const

export default function Dashboard({ settings, onLogout }: { settings: Settings, onLogout: () => void }) {
    const [tab, setTab] = useState(0)
    const [message, setMessage] = useState("")
    const [busy, setBusy] = useState(false)
    const locked = useRef(false)
    const client = useQueryClient()
    const [auto, setAuto] = useState(true)
    const [logs, setLogs] = useState(true)
    const intervals = settings.admin.intervalsMs
    const invalidate = (key: string) => client.invalidateQueries({ queryKey: [key] })
    const online = useEvents((event) => {
        if (event === "banners" || event === "ready") void invalidate("banners")
        if (["settings", "results", "voting", "ready"].includes(event)) void invalidate("settings")
        if (["votes", "teams", "ready"].includes(event) && (auto || tab !== 0 || event === "teams"))
            void invalidate("overview")
        if (["votes", "ready"].includes(event)) void invalidate("students")
        if (logs && ["votes", "logs", "ready"].includes(event)) void invalidate("logs")
    })
    useEffect(() => {
        if (online) return
        const timer = setInterval(
            () => void client.invalidateQueries({ queryKey: ["settings"] }),
            intervals.statusCheck,
        )
        return () => clearInterval(timer)
    }, [client, online, intervals.statusCheck])
    const overview = useQuery({
        queryKey: ["overview"],
        queryFn: getOverview,
        refetchInterval: !online && (auto || tab !== 0) ? intervals.refresh : false,
    })
    useEffect(() => {
        if (!message) return
        const timer = setTimeout(() => setMessage(""), 4000)
        return () => clearTimeout(timer)
    }, [message])
    async function run(operation: () => Promise<unknown>, success: string) {
        if (locked.current) return false
        locked.current = true
        setBusy(true)
        try {
            await operation()
            await Promise.all(["settings", "overview", "students", "logs"].map(invalidate))
            setMessage(success)
            return true
        } catch (error) {
            setMessage(errorText(error))
            return false
        } finally {
            locked.current = false
            setBusy(false)
        }
    }
    const Page = tabs[tab][2]
    return (
        <div className="mx-auto w-[min(94vw,1280px,calc(100vw-2rem))] py-2 text-slate-900">
            <header className="mb-5 flex flex-wrap items-center justify-between gap-2 text-white">
                <strong className="text-base sm:text-xl">XTB Admin panel v2</strong>
                <span className="flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-2 text-xs">
                    <span className={"size-2 rounded-full " + (online ? "bg-emerald-300" : "bg-amber-300")} />
                    {online ? "SSE · подключено" : "Резервный опрос"}
                </span>
            </header>
            <main
                className="rounded-3xl bg-white p-3 shadow-xl sm:p-6 xl:p-8 [&_h2]:text-xl [&_h2]:font-bold [&_small]:text-sm [&_small]:text-slate-500
            [&_select]:min-w-0 [&_select]:rounded-xl [&_select]:border [&_select]:border-slate-200 [&_select]:bg-white [&_select]:p-2.5
            [&_input:not([type=checkbox])]:min-w-0 [&_input:not([type=checkbox])]:rounded-xl [&_input:not([type=checkbox])]:border [&_input:not([type=checkbox])]:border-slate-200 [&_input:not([type=checkbox])]:p-2.5"
            >
                <div className="flex items-center justify-between gap-2">
                    <h1 className="min-w-0 text-xl font-bold tracking-tight sm:text-3xl">Панель администратора</h1>
                    <Action className="shrink-0" onClick={onLogout} aria-label="Выйти" title="Выйти">
                        <LogOut aria-hidden /><span className="hidden sm:inline">Выйти</span>
                    </Action>
                </div>
                <nav className="my-5 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 sm:grid-cols-4 lg:grid-cols-7">
                    {tabs.map(([title, Icon], i) => (
                        <button
                            key={title}
                            aria-current={tab === i ? "page" : undefined}
                            onClick={() => setTab(i)}
                            className="flex cursor-pointer items-center justify-center gap-1 rounded-xl px-1 py-3 text-xs font-medium text-slate-600 hover:bg-blue-50 aria-[current=page]:bg-blue-600 aria-[current=page]:text-white sm:gap-2 sm:text-sm"
                        >
                            <Icon size={17} />
                            {title}
                        </button>
                    ))}
                </nav>
                {overview.isError && (
                    <p role="alert" className="mb-3 text-rose-700">
                        Не удалось обновить данные. <Action onClick={() => overview.refetch()}>Повторить</Action>
                    </p>
                )}
                {overview.isPending && <p>Загружаем данные…</p>}
                {overview.data && (
                    <Context.Provider value={{ settings, overview: overview.data, run, busy, online }}>
                        <Page
                            auto={tab === 1 ? logs : auto}
                            setAuto={tab === 1 ? setLogs : setAuto}
                            openResults={() => setTab(4)}
                            refresh={() => overview.refetch()}
                            fetching={overview.isFetching}
                            updated={overview.dataUpdatedAt}
                        />
                    </Context.Provider>
                )}
            </main>
            {message && (
                <div
                    role="status"
                    className="fixed bottom-6 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-xl bg-slate-900 px-5 py-3 text-white shadow-xl"
                >
                    {message}
                </div>
            )}
        </div>
    )
}
