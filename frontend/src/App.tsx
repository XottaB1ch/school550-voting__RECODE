import VotingPageMain from "@/components/pages/Voting/VotingPageMain"
import AdminPageMain from "@/components/pages/Admin/AdminPageMain"
import { lazy, Suspense } from "react"

const ResultsPageMain = lazy(() => import("@/components/pages/Statistics/ResultsPageMain"))

export default function App() {
    const hostname = window.location.hostname

    if (hostname.startsWith('admin.')) {return <AdminPageMain />}
    if (hostname.startsWith('results.')) {return <Suspense fallback="Загрузка…"><ResultsPageMain /></Suspense>}
    return <VotingPageMain />
}
