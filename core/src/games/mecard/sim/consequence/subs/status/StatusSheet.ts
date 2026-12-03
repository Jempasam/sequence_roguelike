import type { StatusType } from "../../../status/Status"

import type { Reaction } from "../../Reaction"

/** What a round does to the life of the holder of a status. */
export interface RoundChange {
    readonly damage: number
    readonly heal: number
}

/** What holding a status does, measured on small battles: see {@link measureStatus}. */
export interface StatusSheet {
    readonly type: StatusType

    /** What its holder answers while it holds it. */
    readonly reactions: readonly Reaction[]

    /** How many levels a step of its holder takes of it. */
    readonly lostPerStep: number

    /** What the round it is put on in does at level 2, then the next one, at level 1. */
    readonly rounds: readonly [atTwo: RoundChange, atOne: RoundChange]

    /** How many passes go by before the first blow of its holder lands, `Infinity` when it never does. */
    readonly delay: number
}

/** What a round does at a level, from what it does at levels 1 and 2: a straight line through both. */
function atLevel(atOne: number, atTwo: number, level: number): number {
    return Math.max(0, atOne + (level - 1) * (atTwo - atOne))
}

/** What a round does to the holder of a status at a level. */
export function changeAt({ rounds: [atTwo, atOne] }: StatusSheet, level: number): RoundChange {
    return {
        damage: atLevel(atOne.damage, atTwo.damage, level),
        heal: atLevel(atOne.heal, atTwo.heal, level),
    }
}

/**
 * What the rounds after the first one do to the holder of a status put on at a level, one level fewer each
 * round: what a trial of one round does not show.
 */
export function laterChange(sheet: StatusSheet, level: number): RoundChange {
    let damage = 0
    let heal = 0
    for(let left = level - 1; left > 0; left--){
        const change = changeAt(sheet, left)
        damage += change.damage
        heal += change.heal
    }
    return { damage, heal }
}
