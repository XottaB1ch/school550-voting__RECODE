import type { POSSIBLE_STATES } from "@/types/possible_site_states"

export type VOTING_CONTEXT = {
    currentState: POSSIBLE_STATES
    setCurrentState: (state: POSSIBLE_STATES) => void
}
