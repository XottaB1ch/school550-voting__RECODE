import { deleteCookie } from "@/utils/cookies_pack"
import { Button } from "@/components/ui/button"
export default function ResultsPageMain() {
    return (
        <div>
            Заглушка для страницы статистики. В разработке.
            <Button onClick={() => {
                    deleteCookie("is_user_voted", {domain: "GLOBAL"})
                    deleteCookie("voting_agreement_accepted", {domain: "GLOBAL"})
                    }
                } className="mt-4 bg-red-600 text-white hover:bg-red-700">
                Сбросить куки НЕ ВОЗВРАЩАЕТ НА ГЛАВНУЮ (ПОКА)
            </Button>
        </div>
    )
}