import { useCallback, useEffect, useRef, useState } from "react"
import { BASE_URL, publicApi } from "@/api/client"
import { useEvents } from "@/api/useEvents"
import { useVotingContext } from "@/components/contexts/votingContext"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

function Slideshow({ ids, seconds }: { ids: string[], seconds: number }) {
    const [index, setIndex] = useState(0)
    const [failed, setFailed] = useState<string[]>([])
    const available = ids.filter(id => !failed.includes(id))
    const id = available[index % (available.length || 1)]
    useEffect(() => {
        if (available.length < 2) return
        const timer = setInterval(() => setIndex(i => (i + 1) % available.length), seconds * 1000)
        return () => clearInterval(timer)
    }, [available.length, seconds])
    if (!id) return null
    return (
        <CardContent className="px-4 pb-5 md:px-8 md:pb-8">
            <div className="relative grid aspect-2/1 w-full place-items-center overflow-hidden rounded-2xl bg-slate-50">
                {available.map((item, i) => (item === id || i === (index + 1) % available.length) && (
                    <img key={item} src={BASE_URL + "/banners/" + item} alt={`Реклама №${i + 1}`}
                        aria-hidden={item !== id} onError={() => setFailed(prev => [...prev, item])}
                        className={`absolute inset-0 size-full object-contain transition-opacity duration-500 motion-reduce:transition-none ${item === id ? "opacity-100" : "opacity-0"}`} />
                ))}
            </div>
        </CardContent>
    )
}

export function VotingDisabled() {
    const { setCurrentState } = useVotingContext()
    const [ads, setAds] = useState<{ ids: string[], seconds: number, showOffer: boolean } | null>(null)
    const pending = useRef<AbortController | null>(null)
    const check = useCallback(async () => {
        pending.current?.abort()
        const controller = new AbortController()
        pending.current = controller
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(6000)])
        try {
            const response = await publicApi.config.$get({}, { init: { signal } })
            if (!response.ok) return
            const config = await response.json()
            if (signal.aborted) return
            if (config.isActive) {
                setCurrentState("voting")
                return
            }
            const result = await publicApi.banners.$get({}, { init: { signal } })
            if (!result.ok) throw new Error("BANNERS_LOAD_FAILED")
            const list = await result.json()
            if (!signal.aborted) setAds(list)
        } catch {
            if (!controller.signal.aborted) setAds(null)
        }
    }, [setCurrentState])
    const online = useEvents(event => {
        if (["ready", "voting", "banners"].includes(event)) void check()
    })
    useEffect(() => {
        const initial = setTimeout(check, 0)
        return () => {
            clearTimeout(initial)
            pending.current?.abort()
        }
    }, [check])
    useEffect(() => {
        if (online) return
        const timer = setInterval(check, 30000)
        return () => clearInterval(timer)
    }, [online, check])
    return (
        <Card className="w-[min(800px,calc(100vw-2rem))] shadow-[0_10px_30px_rgba(0,0,0,0.25)] border-0 rounded-3xl overflow-hidden">
            <CardHeader className="text-center px-6 md:px-8">
                <CardTitle className="text-[clamp(1rem,5vw,1.6rem)] font-semibold text-slate-800 leading-[1.4]">ГОЛОСОВАНИЕ НЕДОСТУПНО</CardTitle>
            </CardHeader>
            {ads?.showOffer && (
                <CardContent className="px-4 pb-5 md:px-8 md:pb-8">
                    <div className="rounded-2xl border-2 border-dashed border-blue-500 bg-slate-50 p-4 text-center sm:p-6">
                        <h2 className="mb-3 text-xl font-semibold text-blue-600">ТУТ МОГЛА БЫТЬ ВАША РЕКЛАМА</h2>
                        <div className="space-y-1.5 text-[clamp(0.875rem,2.5vw,1.125rem)] leading-relaxed text-slate-600">
                            <p>Для размещения рекламы свяжитесь с администратором.</p>
                            <p>Почта: <a className="font-medium break-all hover:underline" href="mailto:admin@school550-voting.ru">admin@school550-voting.ru</a></p>
                            <p>Телефон: <a className="font-medium hover:underline" href="tel:+79516706543">+7(951)670-65-43</a></p>
                        </div>
                    </div>
                </CardContent>
            )}
            {ads && ads.ids.length > 0 && <Slideshow key={ads.ids.join(",")} {...ads} />}
        </Card>
    )
}
