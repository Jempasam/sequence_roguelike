import { isLost } from "../../battle/sight/sight"
import type { Team } from "../../battle/Team"
import type { Unit } from "../../battle/Unit"

import type { Judging, JudgeRule } from "../JudgeRule"

/**
 * How close a unit stands to the line in front of another: 0 behind it, else `1 / (1 + d)`, `d` its distance
 * in meters to the half-line starting from `from` the way it faces. 1 right in front.
 */
export function lineCloseness(from: Unit, to: Unit): number {
    const facing = from.direction.normalized
    if(!facing) return 0
    const offset = to.position.minus(from.position)
    const along = offset.dot(facing)
    if(along <= 0) return 0
    return 1 / (1 + offset.minus(facing.times(along)).length)
}

/** What standing in line with an enemy weighs, in hearts. */
export interface LineWeights {
    /** What how close a unit stands in front of an enemy weighs: a cost when negative. */
    readonly exposed: number

    /** What how close an enemy stands in front of the unit weighs. */
    readonly aim: number
}

/** Weighs who stands in line with whom, for each living member of a team and each enemy standing. */
export class LineUp implements JudgeRule {

    constructor(private readonly weights: LineWeights){}


    public end(judging: Judging, team: Team, add: (amount: number) => void): void {
        const { exposed, aim } = this.weights
        for(const unit of judging.members(team)){
            if(!unit.alive) continue
            for(const other of judging.battle.units){
                if(!other.alive || !other.decisive || other.team === unit.team || isLost(other)) continue
                add(exposed * lineCloseness(other, unit) + aim * lineCloseness(unit, other))
            }
        }
    }
}
