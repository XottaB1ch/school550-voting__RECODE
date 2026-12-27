import { cn } from "cn"
import { QueryClient, useQuery } from "@tanstack/react-query"

import { publicApi } from "@/api/client"
import { useEvents } from "@/api/useEvents"

import { Button } from "@/components/ui/button"
import { VoteChart } from "@/components/pages/Results/shared/VoteChart"
import { Summary } from "@/components/pages/Results/shared/Summary"
import { ordered } from "@/components/pages/Results/shared/order"

const client = new QueryClient()
export default function ResultsPageMain() {
    const online = useEvents((event) => {
        if (["ready", "votes", "teams", "results"].includes(event)) {
            void client.invalidateQueries({ queryKey: ["results"] })
        }
    })
    const { data, isPending, isError, refetch } = useQuery(
        {
            queryKey: ["results"],
            queryFn: async ({ signal }) => {
                const response = await publicApi.results.$get(
                    {},
                    { init: { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]) } }
                )
                if (!response.ok) throw new Error("RESULTS_LOAD_FAILED")
                return response.json()
            },
            retry: false,
            refetchOnWindowFocus: false,
            refetchInterval: online ? false : 30000
        },
        client
    )
    const teams = data ? ordered(data.teams, data.settings.sort) : []

    function renderContent() {
        if (isPending)
            return (
                <p role="status" className="col-span-full text-center">
                    Загружаем результаты…
                </p>
            )
        if (!isError && !data.settings.visible) {
            return <p className="col-span-full text-center">Результаты пока недоступны</p>
        }
        if (isError || !teams.length) {
            return (
                <div className="col-span-full space-y-4 text-center">
                    <p role={isError ? "alert" : "status"}>
                        {isError ? "Не удалось загрузить результаты." : "Пока нет команд для отображения."}
                    </p>
                    <Button onClick={() => refetch()}>{isError ? "Повторить" : "Обновить"}</Button>
                </div>
            )
        }
        return (
            <>
                <VoteChart
                  teams={teams}
                  options={data.settings}
                  className={cn(
                    "h-[clamp(12rem,39dvh,70vw)] portrait:[@media(max-height:650px)]:h-[29dvh]",
                    "sm:landscape:h-[max(14rem,67dvh)]"
                  )}
                />
                {data.settings.summary && (
                    <Summary
                      teams={teams}
                      className={cn(
                        "border-t border-slate-200 pt-(--gap) sm:landscape:self-center",
                        "sm:landscape:border-t-0 sm:landscape:border-l sm:landscape:pt-0",
                        "sm:landscape:pl-(--gap)"
                      )}
                    />
                )}
            </>
        )
    }

    return (
        <main
          data-summary={data?.settings.summary}
          className={cn(
            "mx-auto grid w-[min(calc(100vw-2rem),94vw,190dvh)] max-w-full grid-cols-1",
            "gap-(--gap) rounded-3xl bg-white p-[clamp(0.75rem,3vmin,5rem)]",
            "text-[clamp(0.875rem,1.65vw,3.5rem)] shadow-xl [--gap:clamp(1rem,2vmin,4rem)]",
            "portrait:[@media(max-height:650px)]:[--gap:0.75rem]",
            "data-[summary=true]:sm:landscape:grid-cols-[minmax(0,1fr)_max(15rem,34%)]",
            "sm:landscape:text-[clamp(0.875rem,min(1.65vw,3dvh),3.5rem)]"
          )}
        >
            <h1
              className={cn(
                "col-span-full text-center text-[clamp(1.25rem,3vw,7rem)] leading-[1.2] font-bold",
                "tracking-tight text-slate-900",
                "sm:landscape:text-[clamp(1.25rem,min(3vw,5dvh),7rem)]"
              )}
            >
                Результаты голосования
            </h1>
            {renderContent()}
        </main>
    )
}
