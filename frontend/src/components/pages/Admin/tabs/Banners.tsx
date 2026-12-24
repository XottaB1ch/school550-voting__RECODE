import { useEffect, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ImagePlus, Trash2 } from "lucide-react"
import { adminApi } from "@/api/client"
import { read, timeout } from "../shared/api"
import { useAdmin } from "../shared/context"
import { Action, Confirm, Panel, Toggle } from "../shared/ui"

const api = adminApi.banners

function Preview({ id, index }: { id: string, index: number }) {
    const { data, isError } = useQuery({
        queryKey: ["banner-preview", id],
        queryFn: async ({ signal }) => {
            const response = await api[":id"].$get({ param: { id } }, { init: { signal } })
            if (!response.ok) throw new Error("Preview unavailable")
            return response.blob()
        },
        staleTime: Infinity,
        gcTime: 0,
    })
    const ref = useRef<HTMLImageElement>(null)
    useEffect(() => {
        if (!data || !ref.current) return
        const url = URL.createObjectURL(data)
        ref.current.src = url
        return () => URL.revokeObjectURL(url)
    }, [data])
    return isError ? <small>Не удалось загрузить превью</small> : (
        <img ref={ref} alt={`Баннер ${index + 1}`} className="aspect-2/1 w-full bg-slate-50 object-contain" />
    )
}

export default function Banners() {
    const { busy, run, online, settings } = useAdmin()
    const input = useRef<HTMLInputElement>(null)
    const [remove, setRemove] = useState<string>()
    const [progress, setProgress] = useState("")
    const { data, refetch, isError } = useQuery({
        queryKey: ["banners"],
        queryFn: () => read(api.$get({}, timeout())),
        refetchInterval: online ? false : settings.admin.intervalsMs.refresh,
    })
    if (isError) return <Action onClick={() => void refetch()}>Повторить загрузку рекламы</Action>
    if (!data) return <p>Загружаем баннеры…</p>
    const { enabled, seconds, ids } = data

    function save(json: { enabled: boolean } | { seconds: number }) {
        void run(async () => {
            await read(api.settings.$post({ json }, timeout()))
            await refetch()
        }, "Настройки рекламы сохранены")
    }
    function upload(files: File[]) {
        if (!files.length) return
        void run(async () => {
            if (files.length + ids.length > 20) throw new Error("Можно разместить до 20 баннеров.")
            if (files.some(file => file.size > 5 * 1024 * 1024)) throw new Error("Максимальный размер файла — 5 МБ.")
            try {
                for (const [i, image] of files.entries()) {
                    setProgress(`Загрузка ${i + 1} из ${files.length}…`)
                    await read(api.upload.$post({ form: { image } }, { init: { signal: AbortSignal.timeout(60000) } }))
                }
            } finally {
                setProgress("")
                await refetch()
            }
        }, "Баннеры загружены")
    }
    return (
        <div className="grid gap-4">
            <Panel>
                <h2>Реклама</h2>
                <fieldset disabled={busy} className="mt-2 w-fit">
                    <Toggle label="Показывать рекламу" checked={enabled} onChange={enabled => save({ enabled })} />
                </fieldset>
                <small>Баннеры видны только при закрытом голосовании. Один баннер отображается постоянно.</small>
                <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={event => {
                    event.preventDefault()
                    save({ seconds: Number(new FormData(event.currentTarget).get("seconds")) })
                }}>
                    <label className="grid gap-1 text-sm">Время показа каждого баннера, с
                        <input key={seconds} type="number" name="seconds" min={1} max={3600} required defaultValue={seconds} />
                    </label>
                    <Action type="submit" disabled={busy}>Сохранить интервал</Action>
                </form>
            </Panel>
            <Panel>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                    <h2>Баннеры · {ids.length}/20</h2>
                    <input type="file" ref={input} hidden multiple accept="image/jpeg,image/png,image/webp"
                        onChange={event => {
                            upload(Array.from(event.target.files ?? []))
                            event.target.value = ""
                        }} />
                    <Action tone="primary" disabled={busy || ids.length >= 20} onClick={() => input.current?.click()}>
                        <ImagePlus />{progress || "Загрузить баннеры"}
                    </Action>
                </div>
                <small>JPG, PNG или WebP до 5 МБ и 25 Мп. Можно выбрать несколько файлов. Порядок показа — по загрузке.</small>
                {!ids.length && <p className="mt-4 rounded-xl border border-dashed p-6 text-center text-slate-500">Баннеров пока нет</p>}
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {ids.map((id, i) => (
                        <div key={id} className="overflow-hidden rounded-xl border">
                            <Preview id={id} index={i} />
                            <div className="flex items-center justify-between gap-2 p-3 text-sm">
                                Баннер №{i + 1}
                                <Action tone="danger" disabled={busy} onClick={() => setRemove(id)}><Trash2 />Удалить</Action>
                            </div>
                        </div>
                    ))}
                </div>
            </Panel>
            {remove && <Confirm danger title="Удалить баннер?" onCancel={() => setRemove(undefined)} onAccept={() => {
                setRemove(undefined)
                void run(async () => {
                    await read(api.remove.$post({ json: { id: remove } }, timeout()))
                    await refetch()
                }, "Баннер удалён")
            }}>Изображение исчезнет из показа и будет удалено с сервера.</Confirm>}
        </div>
    )
}
