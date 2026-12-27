import { useEffect, useRef, useState } from "react"

import { useQuery } from "@tanstack/react-query"
import { ImagePlus, Trash2 } from "lucide-react"

import { adminApi } from "@/api/client"
import { read, timeout } from "@/components/pages/Admin/shared/api"
import { useAdmin } from "@/components/pages/Admin/shared/context"

import { Action, Confirm, Panel, Toggle, AdminInput, Hint, PanelTitle } from "@/components/pages/Admin/shared/ui"

const api = adminApi.banners

type PreviewProps = {
    id: string
    index: number
}

function Preview({ id, index }: PreviewProps) {
    const { data, isError } = useQuery({
        queryKey: ["banner-preview", id],
        queryFn: async ({ signal }) => {
            const response = await api[":id"].$get({ param: { id } }, { init: { signal } })
            if (!response.ok) throw new Error("Preview unavailable")
            return response.blob()
        },
        staleTime: Infinity,
        gcTime: 0
    })
    const imageRef = useRef<HTMLImageElement>(null)
    useEffect(() => {
        if (!data || !imageRef.current) return
        const url = URL.createObjectURL(data)
        imageRef.current.src = url
        return () => URL.revokeObjectURL(url)
    }, [data])
    return isError ? (
        <Hint>Не удалось загрузить превью</Hint>
    ) : (
        <img
          ref={imageRef}
          alt={`Баннер ${index + 1}`}
          className="aspect-2/1 w-full bg-slate-50 object-contain"
        />
    )
}

export default function Banners() {
    const { busy, run, online, settings } = useAdmin()
    const [pendingRemovalId, setPendingRemovalId] = useState<string>()
    const [progress, setProgress] = useState("")

    const inputRef = useRef<HTMLInputElement>(null)

    const { data, refetch, isError } = useQuery({
        queryKey: ["banners"],
        queryFn: () => read(api.$get({}, timeout())),
        refetchInterval: online ? false : settings.admin.intervalsMs.refresh
    })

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
            if (files.some((file) => file.size > 5 * 1024 * 1024)) throw new Error("Максимальный размер файла - 5 МБ.")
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

    function onAcceptRemove() {
        if (!pendingRemovalId) return

        setPendingRemovalId(undefined)
        void run(async () => {
            await read(api.remove.$post({ json: { id: pendingRemovalId } }, timeout()))
            await refetch()
        }, "Баннер удалён")
    }

    function onChangeFiles(event: React.ChangeEvent<HTMLInputElement>) {
        upload(Array.from(event.target.files ?? []))
        event.target.value = ""
    }

    function onSubmitInterval(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault()
        save({ seconds: Number(new FormData(event.currentTarget).get("seconds")) })
    }

    if (isError) return <Action onClick={() => void refetch()}>Повторить загрузку рекламы</Action>

    if (!data) return <p>Загружаем баннеры…</p>

    const { enabled, seconds, ids } = data

    return (
        <div className="grid gap-4">
            <Panel>
                <PanelTitle>Реклама</PanelTitle>
                <fieldset disabled={busy} className="mt-2 w-fit">
                    <Toggle
                      label="Показывать рекламу"
                      checked={enabled}
                      onChange={(enabled) => save({ enabled })}
                    />
                </fieldset>
                <Hint>Баннеры видны только при закрытом голосовании. Один баннер отображается постоянно.</Hint>
                <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={onSubmitInterval}>
                    <label className="grid gap-1 text-sm">
                        Время показа каждого баннера, с
                        <AdminInput
                          key={seconds}
                          name="seconds"
                          type="number"
                          defaultValue={seconds}
                          min={1}
                          max={3600}
                          required
                        />
                    </label>
                    <Action type="submit" disabled={busy}>
                        Сохранить интервал
                    </Action>
                </form>
            </Panel>
            <Panel>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                    <PanelTitle>Баннеры · {ids.length}/20</PanelTitle>
                    <AdminInput
                      ref={inputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      hidden
                      multiple
                      onChange={onChangeFiles}
                    />
                    <Action
                      tone="primary"
                      disabled={busy || ids.length >= 20}
                      onClick={() => inputRef.current?.click()}
                    >
                        <ImagePlus />
                        {progress || "Загрузить баннеры"}
                    </Action>
                </div>
                <Hint>
                    JPG, PNG или WebP до 5 МБ и 25 Мп. Можно выбрать несколько файлов. Порядок показа - по загрузке.
                </Hint>
                {!ids.length && (
                    <p className="mt-4 rounded-xl border border-dashed p-6 text-center text-slate-500">
                        Баннеров пока нет
                    </p>
                )}
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {ids.map((id, i) => (
                        <div key={id} className="overflow-hidden rounded-xl border">
                            <Preview id={id} index={i} />
                            <div className="flex items-center justify-between gap-2 p-3 text-sm">
                                Баннер №{i + 1}
                                <Action
                                  tone="danger"
                                  disabled={busy}
                                  onClick={() => setPendingRemovalId(id)}
                                >
                                    <Trash2 />
                                    Удалить
                                </Action>
                            </div>
                        </div>
                    ))}
                </div>
            </Panel>
            {pendingRemovalId && (
                <Confirm
                  title="Удалить баннер?"
                  danger
                  onCancel={() => setPendingRemovalId(undefined)}
                  onAccept={onAcceptRemove}
                >
                    Изображение исчезнет из показа и будет удалено с сервера.
                </Confirm>
            )}
        </div>
    )
}
