import { Vector2 } from "../../../base/Vector2"
import { SLASH } from "../../../card/subs/attack/Slash"
import { WAIT } from "../../../card/subs/movement/Wait"
import { Heart } from "../../../heart/Heart"
import { RED_HEART } from "../../../heart/subs/RedHeartKind"
import type { StatusType } from "../../../status/Status"

import { LAB } from "../../Lab"
import { measureReactions } from "../../measureReactions"
import type { Scenario } from "../../Scenario"

import type { RoundChange, StatusSheet } from "./StatusSheet"
import { MEASURED_LEVEL, StatusSubject } from "./StatusSubject"

/** The side of the arena of the trials, the holder at its middle. */
const SIZE = 21
const CENTER = new Vector2(10, 10)

/** The full and empty hearts of each unit, so both damage and healing show. */
const HEARTS = 15

function hearts(): Heart[] {
    const empty = Array.from({ length: HEARTS }, () => new Heart(RED_HEART, true))
    return [...Heart.many(RED_HEART, HEARTS), ...empty]
}

/** The holder, and a foe standing some meters ahead of it. */
function scenarioOf(ahead: number): Scenario {
    return {
        arena: SIZE,
        holder: { name: "sonde", team: "Sonde", position: CENTER, direction: Vector2.UP, hearts: hearts() },
        others: [{
            name: "mannequin", team: "Mannequins", position: CENTER.plus(Vector2.UP.times(ahead)),
            direction: Vector2.DOWN, hearts: hearts(),
        }],
    }
}

/** A foe far enough to be left out of everything. */
const FAR = 9

/** A foe close enough to be struck. */
const CLOSE = 1

function changeOf(lost: number): RoundChange {
    return { damage: Math.max(0, lost), heal: Math.max(0, -lost) }
}

/** The pass the first blow of the holder lands in, less one. */
function delayOf(type: StatusType): number {
    const found = LAB.run(scenarioOf(CLOSE), new StatusSubject(type, { early: true, cards: [SLASH] }))
    if(!found) return 0
    const { holder, others: [foe], facts } = found
    const blow = facts.find(fact => {
        return fact.type === "damaged" && fact.unit === foe.unit && fact.by === holder.unit
    })
    return blow ? Math.max(0, blow.pass - 1) : Infinity
}

/**
 * What holding a status does, at the {@link MEASURED_LEVEL}: what its holder answers, what a step takes of
 * it, what two rounds do to its life, and how long it keeps it from striking.
 */
export function measureStatus(type: StatusType): StatusSheet {
    let left = MEASURED_LEVEL
    const stepped = (level: number): void => { left = level }
    const waiting = new StatusSubject(type, { early: true, cards: [WAIT], stepped })
    const found = LAB.run(scenarioOf(FAR), waiting, 2)
    const lives = found ? [found.holder.before, ...found.ends].map(each => each.life) : []
    const lost = (round: number): number => (lives[round] ?? 0) - (lives[round + 1] ?? lives[round] ?? 0)
    return {
        type,
        reactions: measureReactions(new StatusSubject(type)),
        lostPerStep: Math.max(0, MEASURED_LEVEL - left),
        rounds: [changeOf(lost(0)), changeOf(lost(1))],
        delay: delayOf(type),
    }
}
