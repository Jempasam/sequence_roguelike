import type { Battle } from "../../../battle/Battle"
import type { Unit } from "../../../battle/Unit"

/**
 * What the heuristics that see no geometry know of the battle: what our side misses and has, taken once as a
 * decision starts, without playing anything.
 */
export interface Situation {
    /** The hearts our side, ourselves included, may still get back. */
    readonly missing: number

    /** The life our side, ourselves included, may still lose. */
    readonly allyLife: number

    /** The living allies, ourselves left out. */
    readonly allies: number
}

/** A situation with nobody in it. */
export const EMPTY_SITUATION: Situation = { missing: 0, allyLife: 0, allies: 0 }

/** The situation of a unit in a battle. */
export function situationOf(view: Battle, unit: Unit): Situation {
    let missing = 0
    let allyLife = 0
    let allies = 0
    for(const other of view.units){
        if(!other.alive || !other.touchable || other.team !== unit.team) continue
        missing += other.missing
        allyLife += other.life
        if(other !== unit) allies++
    }
    return { missing, allyLife, allies }
}
