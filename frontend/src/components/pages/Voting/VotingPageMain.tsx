import { useState } from "react"

import { VotingAgreement } from "./Subparts/VotingAgreement"
import { VotingForm } from "./Subparts/VotingForm"
import { VotingEnd } from "./Subparts/VotingEnd"
import { VotingDisabled } from "./Subparts/VotingDisabled"

import { getCookieByName } from "@/utils/cookies_pack"
import { VotingContext } from "@/components/contexts/voitingContext"
import type { POSSIBLE_STATES } from "@/types/possible_site_states"

export default function VotingPageMain(){
    const [currentState, setCurrentState] = useState<POSSIBLE_STATES>(() => {
        if (getCookieByName('voting_agreement_accepted') === undefined) {return "agreement"}
        if (getCookieByName('is_user_voted') !== undefined) {return "vote_success"}
        return "voting"
    })

    return(
        <VotingContext.Provider value={{currentState, setCurrentState}}>
            {currentState === "agreement" && <VotingAgreement />}
            {currentState === "voting" && <VotingForm />}
            {(currentState === "vote_success" || currentState === "vote_error") && <VotingEnd />}
            {currentState === "disabled" && <VotingDisabled />}
        </VotingContext.Provider>
    )
}