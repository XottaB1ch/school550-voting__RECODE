import { useCallback, useEffect, useRef, useState } from "react"

import { cn } from "cn"
import useEmblaCarousel from "embla-carousel-react"
import { ArrowUpRight } from "lucide-react"

import { BASE_URL, publicApi } from "@/api/client"
import { useEvents } from "@/api/useEvents"
import { useVotingContext } from "@/components/contexts/votingContext"

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

function AdContacts() {
    return (
        <div className="space-y-1.5 text-[clamp(0.875rem,2.5vw,1.125rem)] leading-relaxed text-slate-600">
            <p>Для размещения рекламы свяжитесь с администратором.</p>
            <p>
                Почта:{" "}
                <a href="mailto:admin@school550-voting.ru" className="font-medium break-all hover:underline">
                    admin@school550-voting.ru
                </a>
            </p>
            <p>
                Телефон:{" "}
                <a href="tel:+79516706543" className="font-medium hover:underline">
                    +7(951)670-65-43
                </a>
            </p>
        </div>
    )
}

function AdOffer() {
    return (
        <CardContent className="px-4 pb-5 md:px-8 md:pb-8">
            <div className="rounded-2xl border-2 border-dashed border-blue-500 bg-slate-50 p-4 text-center sm:p-6">
                <h2 className="mb-3 text-xl font-semibold text-blue-600">ТУТ МОГЛА БЫТЬ ВАША РЕКЛАМА</h2>
                <AdContacts />
            </div>
        </CardContent>
    )
}

type SlideshowProps = {
    ids: string[]
    seconds: number
}

function Slideshow({ ids, seconds }: SlideshowProps) {
    const [isContactOpen, setContactOpen] = useState(false)
    const [index, setIndex] = useState(0)
    const [failed, setFailed] = useState<string[]>([])
    const available = ids.filter((id) => !failed.includes(id))
    const hasMultipleBanners = available.length > 1
    const [viewportRef, carousel] = useEmblaCarousel({
        active: hasMultipleBanners,
        loop: true,
        breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } }
    })

    function onErrorBanner(item: string) {
        setFailed((prev) => (prev.includes(item) ? prev : [...prev, item]))
    }

    function onKeyDownCarousel(event: React.KeyboardEvent<HTMLDivElement>) {
        if (!hasMultipleBanners) return
        if (event.key === "ArrowLeft") {
            carousel?.scrollPrev()
        } else if (event.key === "ArrowRight") {
            carousel?.scrollNext()
        } else {
            return
        }
        event.preventDefault()
    }

    useEffect(() => {
        if (!carousel || isContactOpen || !hasMultipleBanners) return
        let timer: number
        function stop() {
            clearTimeout(timer)
        }
        function schedule() {
            stop()
            timer = window.setTimeout(() => carousel?.scrollNext(), seconds * 1000)
        }
        function sync() {
            setIndex(carousel!.selectedScrollSnap())
            schedule()
        }
        carousel.on("select", sync).on("reInit", sync).on("pointerDown", stop).on("pointerUp", schedule)
        schedule()
        return () => {
            stop()
            carousel.off("select", sync).off("reInit", sync).off("pointerDown", stop).off("pointerUp", schedule)
        }
    }, [carousel, seconds, isContactOpen, hasMultipleBanners, available.length])

    if (!available.length) return <AdOffer />

    return (
        <CardContent className="min-w-0 px-4 pb-1 md:px-8 md:pb-3">
            <div
              ref={viewportRef}
              role="region"
              tabIndex={hasMultipleBanners ? 0 : undefined}
              aria-label="Рекламные баннеры"
              className={cn(
                "overflow-hidden rounded-2xl bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500",
                hasMultipleBanners ? "cursor-grab active:cursor-grabbing" : ""
              )}
              onKeyDown={onKeyDownCarousel}
            >
                <div className="flex touch-pan-y select-none">
                    {available.map((item, i) => (
                        <div
                          key={item + i}
                          aria-hidden={hasMultipleBanners && i !== index}
                          className="aspect-2/1 min-w-0 flex-[0_0_100%]"
                        >
                            <img
                              src={BASE_URL + "/banners/" + item}
                              alt={`Реклама №${i + 1}`}
                              draggable={false}
                              className="size-full object-contain"
                              onError={() => onErrorBanner(item)}
                            />
                        </div>
                    ))}
                </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
                {hasMultipleBanners && (
                    <div className="flex flex-wrap items-center">
                        {available.map((item, i) => (
                            <button
                              key={item}
                              type="button"
                              aria-label={`Показать баннер №${i + 1}`}
                              aria-current={i === index}
                              className="group grid h-9 w-6 cursor-pointer place-items-center rounded-lg"
                              onClick={() => carousel?.scrollTo(i)}
                            >
                                <span
                                  className={cn(
                                    "size-2 rounded-full bg-slate-300 transition-colors group-hover:bg-blue-400",
                                    "group-aria-current:bg-blue-600"
                                  )}
                                />
                            </button>
                        ))}
                    </div>
                )}
                <Dialog open={isContactOpen} onOpenChange={setContactOpen}>
                    <DialogTrigger
                      className={cn(
                        "ml-auto inline-flex cursor-pointer items-center gap-1 rounded-xl border",
                        "border-dashed border-blue-500 px-3 py-2 text-sm font-medium text-blue-600",
                        "hover:bg-blue-50"
                      )}
                    >
                        Разместить рекламу <ArrowUpRight size={16} aria-hidden />
                    </DialogTrigger>
                    <DialogContent className="rounded-3xl text-center">
                        <DialogHeader>
                            <DialogTitle className="text-center">Разместить рекламу</DialogTitle>
                        </DialogHeader>
                        <AdContacts />
                    </DialogContent>
                </Dialog>
            </div>
        </CardContent>
    )
}

export function VotingDisabled() {
    const { setCurrentState } = useVotingContext()
    const [ads, setAds] = useState<{
        ids: string[]
        seconds: number
        showOffer: boolean
    } | null>(null)
    const requestRef = useRef<AbortController | null>(null)
    const fetchVotingStatus = useCallback(async () => {
        requestRef.current?.abort()
        const controller = new AbortController()
        requestRef.current = controller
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
            if (!signal.aborted) {
                setAds(list)
            }
        } catch {
            if (!controller.signal.aborted) {
                setAds(null)
            }
        }
    }, [setCurrentState])
    const online = useEvents((event) => {
        if (["ready", "voting", "banners"].includes(event)) {
            void fetchVotingStatus()
        }
    })
    useEffect(() => {
        const initial = setTimeout(fetchVotingStatus, 0)
        return () => {
            clearTimeout(initial)
            requestRef.current?.abort()
        }
    }, [fetchVotingStatus])
    useEffect(() => {
        if (online) return
        const timer = setInterval(fetchVotingStatus, 30000)
        return () => clearInterval(timer)
    }, [online, fetchVotingStatus])
    return (
        <Card
          className={cn(
            "w-[min(800px,calc(100vw-2rem))] border-0 shadow-[0_10px_30px_rgba(0,0,0,0.25)]",
            "overflow-hidden rounded-3xl"
          )}
        >
            <CardHeader className="px-6 text-center md:px-8">
                <CardTitle className="text-[clamp(1rem,5vw,1.6rem)] leading-[1.4] font-semibold text-slate-800">
                    ГОЛОСОВАНИЕ ВРЕМЕННО НЕДОСТУПНО
                </CardTitle>
            </CardHeader>
            {ads?.showOffer && <AdOffer />}
            {ads && ads.ids.length > 0 && <Slideshow key={ads.ids.join(",")} {...ads} />}
        </Card>
    )
}
