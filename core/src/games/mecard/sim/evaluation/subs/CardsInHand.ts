import type { Team } from "../../battle/Team"

import type { Judging, JudgeRule } from "../JudgeRule"
import { NUDGE } from "../weights"

/** Weighs what is kept for later: a {@link NUDGE} for each card in hand, up to the size of the hand. */
export class CardsInHand implements JudgeRule {

    public end(judging: Judging, team: Team, add: (amount: number) => void): void {
        for(const unit of judging.members(team)){
            add(NUDGE * Math.min(unit.hand.length, unit.stats.handSize.value))
        }
    }
}
