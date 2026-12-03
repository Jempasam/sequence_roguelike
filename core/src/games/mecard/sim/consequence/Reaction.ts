import type { DamageType } from "../battle/DamageType"

import type { SheetStatus } from "./CardSheet"
import type { Exchange, Taken } from "./Exchange"
import type { Stimulus } from "./Stimulus"

/** What a subject changes of what a stimulus does to a unit. */
export interface ReactionSide {
    /** The life it loses more, below 0 when it loses less or gets some back. */
    readonly damage: number

    /** The statuses it comes to hold that it would not. */
    readonly statuses: readonly SheetStatus[]

    /** How far from where it would end it ends, in meters. */
    readonly shift: number

    /** Does it turn when it would not, or the other way round? */
    readonly turned: boolean
}

/** What a subject answers to a stimulus: what it changes of it, compared to a holder with nothing. */
export interface Reaction {
    /** The name of the stimulus it answers. */
    readonly stimulus: string

    /** The kind of damage of the stimulus, none when it deals none. */
    readonly nature: DamageType|null

    /** The hearts the holder is spared the first time, below 0 when it loses more. */
    readonly prevented: number

    /** The hearts the holder loses the first time. */
    readonly taken: number

    /** How many times in a row it answers, `Infinity` for as long as it was tried. */
    readonly charges: number

    readonly onHolder: ReactionSide
    readonly onOther: ReactionSide

    /** How many cards more the holder receives. */
    readonly cards: number

    /** Does it leave the holder unhurt by a stimulus that hurts? */
    readonly cancels: boolean

    /** Does it spare the holder a part of the damage? */
    readonly reduces: boolean

    /** Does it make the holder lose more? */
    readonly amplifies: boolean

    /** Does it hurt the other, or put a bad status on it? */
    readonly retaliates: boolean

    readonly displacesOther: boolean
    readonly displacesHolder: boolean
}

/** How far apart two ends must be to count as a displacement, in meters. */
const SHIFT_SLACK = 0.05

/** How many times in a row a stimulus is tried at most: what answers each of them is told permanent. */
export const MOST_CHARGES = 6

function sideOf(found: Taken, bare: Taken): ReactionSide {
    const usual = new Map(bare.statuses.map(({ type, level }) => [type, level]))
    const across = found.move.across - bare.move.across
    const ahead = found.move.ahead - bare.move.ahead
    return {
        damage: found.lost - bare.lost,
        statuses: found.statuses.filter(({ type, level }) => level !== usual.get(type)),
        shift: Math.sqrt(across * across + ahead * ahead),
        turned: found.turned !== bare.turned,
    }
}

function differs({ damage, statuses, shift, turned }: ReactionSide): boolean {
    return damage !== 0 || statuses.length > 0 || shift > SHIFT_SLACK || turned
}

/** Did a doing of a stimulus go another way than it does for a holder with nothing? */
export function answered(found: Exchange, bare: Exchange): boolean {
    return found.cards !== bare.cards || differs(sideOf(found.holder, bare.holder))
        || differs(sideOf(found.other, bare.other))
}

/**
 * What a subject answers to a stimulus, none when it changes nothing.
 *
 * @param found - What the first doing did with it.
 * @param bare - What it does to a holder with nothing.
 * @param charges - How many doings in a row it answered.
 */
export function reactionOf(
    stimulus: Stimulus, found: Exchange, bare: Exchange, charges: number,
): Reaction|null {
    if(charges === 0) return null
    const onHolder = sideOf(found.holder, bare.holder)
    const onOther = sideOf(found.other, bare.other)
    const prevented = -onHolder.damage
    const taken = Math.max(0, found.holder.lost)
    return {
        stimulus: stimulus.name,
        nature: stimulus.nature,
        prevented, taken, charges, onHolder, onOther,
        cards: found.cards - bare.cards,
        cancels: prevented > 0 && taken === 0,
        reduces: prevented > 0 && taken > 0,
        amplifies: prevented < 0,
        retaliates: onOther.damage > 0 || onOther.statuses.some(({ type }) => type.polarity === "negative"),
        displacesOther: onOther.shift > SHIFT_SLACK,
        displacesHolder: onHolder.shift > SHIFT_SLACK,
    }
}
