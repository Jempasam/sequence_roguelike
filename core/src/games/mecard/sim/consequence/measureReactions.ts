import { Vector2 } from "../base/Vector2"
import type { StatBases } from "../battle/Unit"
import { Heart } from "../heart/Heart"
import { RED_HEART } from "../heart/subs/RedHeartKind"

import type { Exchange } from "./Exchange"
import { LAB } from "./Lab"
import { answered, MOST_CHARGES, reactionOf } from "./Reaction"
import type { Reaction } from "./Reaction"
import type { Scenario } from "./Scenario"
import { STIMULI } from "./stimuli"
import type { Stimulus } from "./Stimulus"
import type { Subject } from "./Subject"
import { IdleSubject } from "./subs/idle/IdleSubject"

/** The side of the arena of the trials, the holder at its middle. */
const SIZE = 49
const CENTER = new Vector2(24, 24)

/** The full and empty hearts of each unit: enough to take every doing, and to be healed. */
const FULL_HEARTS = 30
const EMPTY_HEARTS = 5

function hearts(): Heart[] {
    const empty = Array.from({ length: EMPTY_HEARTS }, () => new Heart(RED_HEART, true))
    return [...Heart.many(RED_HEART, FULL_HEARTS), ...empty]
}

function scenarioOf(bases: Partial<StatBases>): Scenario {
    return {
        arena: SIZE,
        holder: {
            name: "sonde", team: "Sonde", position: CENTER, direction: Vector2.UP, hearts: hearts(), bases,
        },
        others: [{
            name: "mannequin", team: "Mannequins", position: CENTER.plus(Vector2.UP.times(4)),
            direction: Vector2.DOWN, hearts: hearts(),
        }],
    }
}

/** What each stimulus does to a holder with nothing, by its name and the bases of the holder. */
const BARE = new Map<string, Exchange|null>()

function bareOf(stimulus: Stimulus, bases: Partial<StatBases>): Exchange|null {
    // The size of the chain changes nothing of what a holder with nothing answers: it is left out of the key.
    const key = `${stimulus.name}/${JSON.stringify({ ...bases, chainSize: undefined })}`
    let found = BARE.get(key)
    if(found === undefined){
        found = LAB.react(scenarioOf(bases), new IdleSubject(), stimulus, () => false)?.[0] ?? null
        BARE.set(key, found)
    }
    return found
}

/**
 * What a subject answers to each of the {@link STIMULI}: one trial for each, the stimulus done again while
 * the subject goes on answering it.
 *
 * @param bases - Those of the holder.
 */
export function measureReactions(subject: Subject, bases: Partial<StatBases> = {}): Reaction[] {
    return STIMULI.flatMap(stimulus => {
        const bare = bareOf(stimulus, bases)
        if(!bare) return []
        let charges = 0
        const done = LAB.react(scenarioOf(bases), subject, stimulus, found => {
            if(!answered(found[found.length - 1], bare)) return false
            charges++
            return found.length < MOST_CHARGES
        })
        if(!done) return []
        const lasting = charges >= MOST_CHARGES ? Infinity : charges
        return reactionOf(stimulus, done[0], bare, lasting) ?? []
    })
}
