import { cn } from "cn"
import { CheckCircle, XCircle } from "lucide-react"

import { useVotingContext } from "@/components/contexts/votingContext"

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export function VotingEnd() {
    const { currentState, setCurrentState } = useVotingContext()
    const isSuccess = currentState === "vote_success"

    function onClickContinue() {
        if (isSuccess) {
            const { protocol, host } = window.location
            window.location.href = `${protocol}//results.${host.replace(/^www\./, "")}`
        } else {
            setCurrentState("voting")
        }
    }

    return (
        <Card className="w-[90vw] max-w-200 rounded-3xl bg-white shadow-2xl">
            <CardHeader className="pb-2 text-center">
                <CardTitle className="text-2xl font-bold text-slate-800 md:text-3xl">
                    {isSuccess ? "Голосование завершено" : "Ошибка голосования"}
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-6 p-6 md:p-8">
                <div
                  className={cn(
                    "flex w-full flex-col items-center gap-3 rounded-2xl p-5 text-center font-semibold text-white shadow-md transition-all duration-300",
                    isSuccess
                      ? "bg-linear-to-r from-emerald-500 to-emerald-600 shadow-emerald-500/30"
                      : "bg-linear-to-r from-red-500 to-rose-600 shadow-red-500/30"
                  )}
                >
                    {isSuccess ? <CheckCircle className="h-10 w-10" /> : <XCircle className="h-10 w-10" />}
                    <p className="max-h-none text-lg leading-relaxed md:text-xl">
                        {isSuccess
                            ? "Ваш голос успешно записан!"
                            : "Не удалось подтвердить запись голоса. Попробуйте ещё раз."}
                    </p>
                </div>
                <Button
                  className={cn(
                    "h-14 w-full rounded-2xl bg-linear-to-r from-blue-600 text-lg font-semibold",
                    "to-blue-500 text-white shadow-lg hover:-translate-y-0.5 hover:shadow-xl",
                    "transition-all duration-300"
                  )}
                  onClick={onClickContinue}
                >
                    {isSuccess ? "Посмотреть результаты" : "Попробовать еще раз"}
                </Button>
            </CardContent>
        </Card>
    )
}
