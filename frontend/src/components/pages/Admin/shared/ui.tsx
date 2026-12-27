import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode, type ComponentProps } from "react"

import { cn } from "cn"
import { RefreshCw } from "lucide-react"

const fieldClasses = "min-w-0 rounded-xl border border-slate-200 bg-white p-2.5"

type AdminInputProps = ComponentProps<"input">
type AdminSelectProps = ComponentProps<"select">
type PanelTitleProps = ComponentProps<"h2">
type HintProps = ComponentProps<"small">

export function AdminInput({ className, ...props }: AdminInputProps) {
    return <input className={cn(fieldClasses, className)} {...props} />
}

export function AdminSelect({ className, ...props }: AdminSelectProps) {
    return <select className={cn(fieldClasses, className)} {...props} />
}

export function PanelTitle({ className, ...props }: PanelTitleProps) {
    return <h2 className={cn("text-xl font-bold", className)} {...props} />
}

export function Hint({ className, ...props }: HintProps) {
    return <small className={cn("text-sm text-slate-500", className)} {...props} />
}

type ActionProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "plain" | "primary" | "danger" }

export function Action({ tone = "plain", className = "", ...props }: ActionProps) {
    const colors = {
        plain: "bg-white border-slate-200 hover:bg-blue-50 hover:text-blue-700",
        primary: "bg-blue-600 border-transparent text-white hover:bg-blue-700",
        danger: "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
    }
    return (
        <button
          type="button"
          className={cn(
            "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium",
            "transition disabled:cursor-default disabled:opacity-50 [&_svg]:size-4",
            colors[tone],
            className
          )}
          {...props}
        />
    )
}

type PanelProps = {
    children: ReactNode
    className?: string
}

export function Panel({ children, className = "" }: PanelProps) {
    return (
        <section className={cn("min-w-0 rounded-2xl border border-slate-200 bg-white p-4 xl:p-5", className)}>
            {children}
        </section>
    )
}

type ToggleProps = {
    label: string
    checked: boolean
    onChange: (v: boolean) => void
}

export function Toggle({ label, checked, onChange }: ToggleProps) {
    return (
        <label className="flex cursor-pointer items-center justify-between gap-3 py-2 text-sm">
            {label}
            <input
              type="checkbox"
              role="switch"
              checked={checked}
              className={cn(
                "h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-300 p-0.5",
                "transition before:block before:size-4 before:rounded-full before:bg-white",
                "before:transition checked:bg-blue-600 checked:before:translate-x-4"
              )}
              onChange={(e) => onChange(e.target.checked)}
            />
        </label>
    )
}

type ConfirmProps = {
    title: string
    children: ReactNode
    onCancel: () => void
    onAccept: () => void
    danger?: boolean
}

export function Confirm({ title, children, onCancel, onAccept, danger = false }: ConfirmProps) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    useEffect(() => {
        const el = dialogRef.current!
        el.showModal()
        return () => el.close()
    }, [])
    return (
        <dialog
          ref={dialogRef}
          aria-label={title}
          className={cn(
            "m-auto w-[min(94vw,440px)] rounded-3xl p-6 text-slate-900",
            "backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm"
          )}
          onCancel={onCancel}
        >
            <PanelTitle>{title}</PanelTitle>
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

type RefreshProps = {
    busy: boolean
    refresh: () => void
}

export function Refresh({ busy, refresh }: RefreshProps) {
    return (
        <Action disabled={busy} onClick={refresh}>
            <RefreshCw className={cn(busy ? "animate-spin" : "")} />
            Обновить
        </Action>
    )
}

type StatusProps = { active: boolean }

export function Status({ active }: StatusProps) {
    return (
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold",
            active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
          )}
        >
            ● Голосование {active ? "открыто" : "закрыто"}
        </span>
    )
}
