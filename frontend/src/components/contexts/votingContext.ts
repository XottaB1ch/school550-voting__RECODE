import { createContext, useContext } from "react"
import type { POSSIBLE_STATES } from "@/types/possible_site_states"

export type VOTING_CONTEXT = {
    currentState: POSSIBLE_STATES
    setCurrentState: (state: POSSIBLE_STATES) => void
}

export const VotingContext = createContext<VOTING_CONTEXT | null>(null)

export function useVotingContext() {
    const _context = useContext(VotingContext)
    if (!_context) {throw new Error("useVotingContext должен использоваться внутри VotingPageMain")}
    return _context
}