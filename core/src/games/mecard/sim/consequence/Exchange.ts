import type { Unit } from "../battle/Unit"
import type { Fact } from "../record/Fact"
import type { StatusType } from "../status/Status"

import { offsetOf } from "./CardSheet"
import type { Offset, SheetStatus } from "./CardSheet"

/** What one doing of a stimulus did to one unit. */
export interface Taken {
    /** The life it lost, below 0 for life it got back. */
    readonly lost: number

    /** The statuses it came to hold, or held at a higher level, with the levels gained. */
    readonly statuses: readonly SheetStatus[]

    /** Where it moved, from where it stood as it was done, in the frame of the holder as it was then. */
    readonly move: Offset

    /** Did it come to face another way? */
    readonly turned: boolean
}

/** What one doing of a stimulus did. */
export interface Exchange {
    readonly holder: Taken
    readonly other: Taken

    /** How many cards the holder received. */
    readonly cards: number
}

/** How far a facing must change to count as a turn. */
const TURN_SLACK = 0.01

function levelsOf(unit: Unit): Map<StatusType, number> {
    return new Map([...unit.statuses].map(([type, status]) => [type, status.level]))
}

/**
 * Watch a unit from now on: what it went through is told when asked.
 *
 * @param frame - The unit whose facing, now, tells what is ahead and across.
 */
function watch(unit: Unit, frame: Unit): () => Taken {
    const { position, direction, life } = unit
    const { direction: facing } = frame
    const levels = levelsOf(unit)
    return () => ({
        lost: life - unit.life,
        statuses: [...levelsOf(unit)].flatMap(([type, level]) => {
            const gained = level - (levels.get(type) ?? 0)
            return gained > 0 ? [{ type, level: gained }] : []
        }),
        move: offsetOf(unit.position.minus(position), facing),
        turned: unit.direction.distance(direction) > TURN_SLACK,
    })
}

/**
 * Do something and tell what it did to a holder and another unit.
 *
 * @param facts - Those of the recorder following the battle, which grow as it is done.
 */
export function exchangeOf(holder: Unit, other: Unit, facts: readonly Fact[], done: () => void): Exchange {
    const from = facts.length
    const ofHolder = watch(holder, holder)
    const ofOther = watch(other, holder)
    done()
    const cards = facts.slice(from).filter(fact => fact.type === "cardReceived" && fact.unit === holder)
    return { holder: ofHolder(), other: ofOther(), cards: cards.length }
}
