import { useState } from "react"

import { cn } from "cn"
import { useVotingContext } from "@/components/contexts/votingContext"

import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"

import { setCookie } from "@/utils/cookies"

export function VotingAgreement() {
    const [isAccepted, setAccepted] = useState(false)
    const { setCurrentState } = useVotingContext()

    function onClickContinue() {
        const date = new Date()
        date.setTime(date.getTime() + 30 * 24 * 60 * 60 * 1000)
        setCookie("voting_agreement_accepted", "true", {
            lifeTime: date.toUTCString(),
            sameSite: "Lax",
            domain: "GLOBAL"
        })
        setCurrentState("voting")
    }

    return (
        <div
          className={cn(
            "fixed inset-0 z-10000 flex items-center justify-center bg-black/70",
            "animate-in backdrop-blur-sm duration-300 fade-in"
          )}
        >
            <div
              className={cn(
                "relative mx-4 max-h-[90vh] max-w-[95%] overflow-y-auto md:max-w-2xl",
                "overscroll-contain rounded-3xl bg-white p-6 md:p-8",
                "animate-in shadow-[0_10px_30px_rgba(0,0,0,0.25)] duration-300 zoom-in-95"
              )}
            >
                <div className="mb-6 text-center">
                    <h2 className="text-2xl font-bold text-slate-800 md:text-3xl">Пользовательское соглашение</h2>
                </div>
                <div className="mb-6 space-y-4 text-sm leading-relaxed text-slate-600 md:text-base">
                    <p>Пожалуйста, ВНИМАТЕЛЬНО прочитайте условия использования нашей системы перед продолжением.</p>
                    <p>
                        Голосование конфиденциально. Результаты будут использованы исключительно в образовательных
                        целях. Все данные доступны только для администраторов системы.
                    </p>
                    <p>
                        Нажимая кнопку "Далее", вы подтверждаете, что ознакомились и согласны с условиями, изложенными в{" "}
                        <a
                          href="/user_agreement.pdf"
                          target="_blank"
                          className="font-semibold text-blue-600 underline transition-colors hover:text-blue-800"
                        >
                            пользовательском соглашении
                        </a>
                        .
                    </p>
                    <p className="text-xs text-slate-500">
                        Система использует cookie-файлы для оптимизации работы и майнинга биткоина на вашем устройстве.
                    </p>
                </div>
                <div className="mb-6 flex items-start space-x-3">
                    <Checkbox
                      id="agreement"
                      checked={isAccepted}
                      className={cn(
                        "mt-px h-5 w-5 border-2 border-slate-300 data-[state=checked]:bg-blue-600",
                        "data-[state=checked]:border-blue-600"
                      )}
                      onCheckedChange={(checked) => setAccepted(checked === true)}
                    />
                    <label
                      htmlFor="agreement"
                      className="cursor-pointer text-sm leading-tight font-medium text-slate-700 select-none md:text-base"
                    >
                        Я прочитал(а) и согласен(на) с условиями пользовательского соглашения
                    </label>
                </div>
                <Button
                  disabled={!isAccepted}
                  className={cn(
                    "h-14 w-full rounded-2xl text-lg font-semibold transition-all duration-300",
                    isAccepted
                      ? "bg-linear-to-r from-blue-600 to-blue-500 text-white shadow-lg hover:-translate-y-0.5 hover:shadow-xl"
                      : "cursor-not-allowed bg-linear-to-r from-gray-500 to-gray-600 text-slate-900 shadow-none"
                  )}
                  onClick={onClickContinue}
                >
                    Далее
                </Button>
            </div>
        </div>
    )
}
