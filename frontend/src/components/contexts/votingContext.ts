import { createContext, useContext } from "react"

import type { VotingContextValue } from "@/types/votingContext"

export const VotingContext = createContext<VotingContextValue | null>(null)

export function useVotingContext() {
    const context = useContext(VotingContext)
    if (!context) throw new Error("useVotingContext must be used inside VotingPageMain")
    return context
}
