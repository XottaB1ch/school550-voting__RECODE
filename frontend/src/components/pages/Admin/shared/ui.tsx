import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react"
import { RefreshCw } from "lucide-react"

export function Action({
    tone = "plain",
    className = "",
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "plain" | "primary" | "danger" }) {
    const colors = {
        plain: "bg-white border-slate-200 hover:bg-blue-50 hover:text-blue-700",
        primary: "bg-blue-600 border-transparent text-white hover:bg-blue-700",
        danger: "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100",
    }
    return (
        <button
            type="button"
            className={
                "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition disabled:cursor-default disabled:opacity-50 [&_svg]:size-4 " +
                colors[tone] +
                " " +
                className
            }
            {...props}
        />
    )
}

export function Panel({ children, className = "" }: { children: ReactNode, className?: string }) {
    return (
        <section className={"min-w-0 rounded-2xl border border-slate-200 bg-white p-4 xl:p-5 " + className}>
            {children}
        </section>
    )
}

export function Toggle({
    label,
    checked,
    onChange,
}: {
    label: string
    checked: boolean
    onChange: (v: boolean) => void
}) {
    return (
        <label className="flex cursor-pointer items-center justify-between gap-3 py-2 text-sm">
            {label}
            <input
                type="checkbox"
                role="switch"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-300 p-0.5 transition before:block before:size-4 before:rounded-full before:bg-white before:transition checked:bg-blue-600 checked:before:translate-x-4"
            />
        </label>
    )
}

export function Confirm({
    title,
    children,
    onCancel,
    onAccept,
    danger = false,
}: {
    title: string
    children: ReactNode
    onCancel: () => void
    onAccept: () => void
    danger?: boolean
}) {
    const dialog = useRef<HTMLDialogElement>(null)
    useEffect(() => {
        const el = dialog.current!
        el.showModal()
        return () => el.close()
    }, [])
    return (
        <dialog
            ref={dialog}
            onCancel={onCancel}
            aria-label={title}
            className="m-auto w-[min(94vw,440px)] rounded-3xl p-6 text-slate-900 backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm"
        >
            <h2>{title}</h2>
            <div className="my-4">{children}</div>
            <div className="flex gap-2">
                <Action onClick={onCancel}>Отмена</Action>
                <Action tone={danger ? "danger" : "primary"} onClick={onAccept}>
                    Подтвердить
                </Action>
            </div>
        </dialog>
    )
}

export function Refresh({ busy, refresh }: { busy: boolean, refresh: () => void }) {
    return (
        <Action disabled={busy} onClick={refresh}>
            <RefreshCw className={busy ? "animate-spin" : ""} />
            Обновить
        </Action>
    )
}

export function Status({ active }: { active: boolean }) {
    return (
        <span
            className={
                "rounded-full px-3 py-1 text-xs font-semibold " +
                (active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")
            }
        >
            ● Голосование {active ? "открыто" : "закрыто"}
        </span>
    )
}
