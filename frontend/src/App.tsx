import VotingPageMain from "@/components/pages/Voting/VotingPageMain"
import AdminPageMain from "@/components/pages/Admin/AdminPageMain"
import ResultsPageMain from "@/components/pages/Statistics/ResultsPageMain"

export default function App() {
    const hostname = window.location.hostname;

    if (hostname.startsWith('admin.')) {return <AdminPageMain />}
    if (hostname.startsWith('results.')) {return <ResultsPageMain />}
    return <VotingPageMain />
}