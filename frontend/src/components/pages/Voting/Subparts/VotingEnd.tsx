import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { CheckCircle, XCircle } from "lucide-react"

import { getCookieByName } from "@/utils/cookies_pack"

import { useVotingContext } from "@/components/contexts/voitingContext"

export function VotingEnd() {
    const {currentState, setCurrentState} = useVotingContext()
    const isSuccess = currentState === "vote_success"

    const onButtonClick = () => {
        if (getCookieByName('is_user_voted') !== undefined) {
            const {protocol, host} = window.location
            window.location.href = `${protocol}//results.${host}`
        } else{
            setCurrentState("voting")
        }
    }

    return (
        <Card className="w-[90vw] max-w-200 bg-white rounded-3xl shadow-2xl">
            <CardHeader className="text-center pb-2">
                <CardTitle className="text-2xl md:text-3xl font-bold text-slate-800">{isSuccess ? "Голосование завершено" : "Ошибка голосования"}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-6 p-6 md:p-8">
                <div 
                    className={
                        `w-full p-5 rounded-2xl text-center font-semibold text-white shadow-md flex flex-col items-center gap-3 transition-all duration-300
                        ${
                            isSuccess ? "bg-linear-to-r from-emerald-500 to-emerald-600 shadow-emerald-500/30" 
                            : "bg-linear-to-r from-red-500 to-rose-600 shadow-red-500/30"
                        }`
                    }
                >
                    {isSuccess ? <CheckCircle className="w-10 h-10" /> : <XCircle className="w-10 h-10" />}
                    <p className="text-lg md:text-xl leading-relaxed max-h-none">
                        {isSuccess ? "Ваш голос успешно записан!" : "Произошла непредвиденная ошибка. Попробуйте ещё раз."}
                    </p>
                </div>
                <Button 
                    className="w-full h-14 text-lg font-semibold rounded-2xl bg-linear-to-r from-blue-600 to-blue-500
                    text-white shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
                    onClick={onButtonClick}
                >
                    {getCookieByName('is_user_voted') !== undefined ? ("Посмотреть результаты") : ("Попробовать еще раз")}
                </Button>
            </CardContent>
        </Card>
    )
}