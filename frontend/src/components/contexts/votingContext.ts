import { createContext, useContext } from "react"
import type { VOTING_CONTEXT } from "@/types/votingContext"

export const VotingContext = createContext<VOTING_CONTEXT | null>(null)

export function useVotingContext() {
    const _context = useContext(VotingContext)
    if (!_context) {throw new Error("useVotingContext must be used inside VotingPageMain")}
    return _context
}