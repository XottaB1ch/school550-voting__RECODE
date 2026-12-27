import { useState } from "react"

import { VotingContext } from "@/components/contexts/votingContext"

import { VotingAgreement } from "@/components/pages/Voting/Subparts/VotingAgreement"
import { VotingForm } from "@/components/pages/Voting/Subparts/VotingForm"
import { VotingEnd } from "@/components/pages/Voting/Subparts/VotingEnd"
import { VotingDisabled } from "@/components/pages/Voting/Subparts/VotingDisabled"

import { getCookieByName } from "@/utils/cookies"

import type { VotingState } from "@/types/votingState"

export default function VotingPageMain() {
    const [currentState, setCurrentState] = useState<VotingState>(() => {
        if (getCookieByName("voting_agreement_accepted") === undefined) return "agreement"
        return "voting"
    })

    return (
        <VotingContext.Provider value={{ currentState, setCurrentState }}>
            {currentState === "agreement" && <VotingAgreement />}
            {currentState === "voting" && <VotingForm />}
            {(currentState === "vote_success" || currentState === "vote_error") && <VotingEnd />}
            {currentState === "disabled" && <VotingDisabled />}
        </VotingContext.Provider>
    )
}
