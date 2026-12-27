import { lazy, Suspense, useCallback, useEffect, useState } from "react"

import { cn } from "cn"
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"

import { adminApi } from "@/api/client"
import { getSettings, timeout } from "@/components/pages/Admin/shared/api"

import { Action } from "@/components/pages/Admin/shared/ui"

const Dashboard = lazy(() => import("./Dashboard"))

type SessionProps = { onLogout: () => void }

function Session({ onLogout }: SessionProps) {
    const settings = useQuery({ queryKey: ["settings"], queryFn: getSettings })
    if (!settings.data) {
        return (
            <div className="rounded-3xl bg-white p-6 text-center">
                {settings.isPending ? (
                    "Проверяем сессию…"
                ) : (
                    <>
                        <p>Не удалось загрузить настройки.</p>
                        <Action onClick={() => settings.refetch()}>Повторить</Action>
                    </>
                )}
            </div>
        )
    }
    return (
        <Suspense fallback="Загрузка панели…">
            <Dashboard settings={settings.data} onLogout={onLogout} />
        </Suspense>
    )
}

export default function AdminPageMain() {
    const [client] = useState(
        () => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
    )
    const [expires, setExpires] = useState(() =>
        localStorage.getItem("admin_token") ? Number(localStorage.getItem("admin_expires")) : 0
    )
    const [error, setError] = useState("")
    const [isLoggingIn, setLoggingIn] = useState(false)
    const logout = useCallback(() => {
        localStorage.removeItem("admin_token")
        localStorage.removeItem("admin_expires")
        client.clear()
        setExpires(0)
        setError("")
    }, [client])
    const expire = useCallback(() => {
        logout()
        setError("Сессия завершена. Войдите снова.")
    }, [logout])

    async function onSubmitLogin(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        if (isLoggingIn) return
        const password = String(new FormData(e.currentTarget).get("password"))
        setLoggingIn(true)
        setError("")
        try {
            const response = await adminApi.login.$post({ json: { password } }, timeout())
            if (response.status !== 200) {
                setError(response.status === 401 ? "Неверный пароль" : "Не удалось войти")
                return
            }
            const { token, expiresAt } = await response.json()
            localStorage.setItem("admin_token", token)
            localStorage.setItem("admin_expires", String(expiresAt))
            setExpires(expiresAt)
        } catch {
            setError("Сервер недоступен. Повторите попытку.")
        } finally {
            setLoggingIn(false)
        }
    }

    useEffect(() => {
        document.title = "XTB Admin panel v2"
        window.addEventListener("admin-expired", expire)
        function syncLogout(event: StorageEvent) {
            if ((event.key === "admin_token" || event.key === null) && !localStorage.getItem("admin_token")) {
                logout()
            }
        }
        window.addEventListener("storage", syncLogout)
        return () => {
            window.removeEventListener("admin-expired", expire)
            window.removeEventListener("storage", syncLogout)
        }
    }, [expire, logout])

    useEffect(() => {
        if (!expires) return
        let timer: number
        function check() {
            clearTimeout(timer)
            const left = expires - Date.now()
            if (left <= 0) {
                expire()
            } else {
                timer = window.setTimeout(check, Math.min(left, 2147483647))
            }
        }
        check()
        document.addEventListener("visibilitychange", check)
        return () => {
            clearTimeout(timer)
            document.removeEventListener("visibilitychange", check)
        }
    }, [expires, expire])

    if (!expires) {
        return (
            <form
              className={cn(
                "grid w-[min(420px,calc(100vw-2rem))] gap-4 rounded-3xl bg-white p-6",
                "text-slate-900 shadow-xl sm:p-8"
              )}
              onSubmit={onSubmitLogin}
            >
                <h1 className="text-xl font-bold">Вход в админ-панель</h1>
                <label className="grid gap-2 text-sm">
                    Пароль
                    <input
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      className="rounded-xl border border-slate-200 p-3"
                    />
                </label>
                {error && (
                    <p role="alert" className="text-sm text-rose-700">
                        {error}
                    </p>
                )}
                <Action
                  type="submit"
                  tone="primary"
                  disabled={isLoggingIn}
                >
                    {isLoggingIn ? "Входим…" : "Войти"}
                </Action>
            </form>
        )
    }

    return (
        <QueryClientProvider client={client}>
            <Session onLogout={logout} />
        </QueryClientProvider>
    )
}
