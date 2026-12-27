import type { VotingState } from "./votingState"

export type VotingContextValue = {
    currentState: VotingState
    setCurrentState: (state: VotingState) => void
}
