import type { Team } from "../../battle/Team"

import type { Judging, JudgeRule } from "../JudgeRule"

/** What seeing an enemy weighs in the note of a round, for each one seen at its end: light. */
export const SPOT_WEIGHT = 0.03

/**
 * Weighs the enemies each living member of a team sees, in a battle with fog: a place to see from pays.
 */
export class Spotting implements JudgeRule {

    /** @param weight - What each enemy seen weighs, in hearts. */
    constructor(private readonly weight: number = SPOT_WEIGHT){}


    public end(judging: Judging, team: Team, add: (amount: number) => void): void {
        const { battle } = judging
        if(!battle.fog) return
        for(const unit of judging.members(team)){
            if(unit.alive) add(this.weight * battle.enemiesOf(unit).length)
        }
    }
}
