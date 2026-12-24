import VotingPageMain from "@/components/pages/Voting/VotingPageMain"
import { lazy, Suspense } from "react"

const ResultsPageMain = lazy(() => import("@/components/pages/Results/ResultsPageMain"))
const AdminPageMain = lazy(() => import("@/components/pages/Admin/AdminPageMain"))

export default function App() {
    const hostname = window.location.hostname

    if (hostname.startsWith('admin.')) {return <Suspense fallback="Загрузка…"><AdminPageMain /></Suspense>}
    if (hostname.startsWith('results.')) {return <Suspense fallback="Загрузка…"><ResultsPageMain /></Suspense>}
    return <VotingPageMain />
}
