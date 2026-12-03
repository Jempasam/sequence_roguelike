import type { Vector2 } from "../base/Vector2"
import type { DamageType } from "../battle/DamageType"
import type { Unit } from "../battle/Unit"
import type { StatusType } from "../status/Status"

import type { Reaction } from "./Reaction"

/** Where something lies seen from a unit, in meters: across toward its right, ahead where it faces. */
export interface Offset {
    readonly across: number
    readonly ahead: number
}

/** A status a unit came to hold, at the highest level it reached. */
export interface SheetStatus {
    readonly type: StatusType
    readonly level: number
}

/** What a block did to a target standing at a place. */
export interface PlaceEffect {
    /** Where the target stood from the unit, before the block. */
    readonly place: Offset

    /** The life it lost. */
    readonly damage: number

    /** The kind of the first damage it took, none when it took none. */
    readonly nature: DamageType|null

    /** The life it got back. */
    readonly heal: number

    /** The shield hearts it gained. */
    readonly shield: number

    readonly statuses: readonly SheetStatus[]

    /** Where the block moved it, from where it stood, in the frame of the unit before the block. */
    readonly shift: Offset

    /** The life it loses more when a pillar stands in the way of that move: what a violent push takes. */
    readonly slam: number
}

/** What a block did to the unit playing it, with nobody in its way. */
export interface SelfEffect {
    /** Where it ended, from where it stood, in its frame before the block. */
    readonly move: Offset

    /** Where it faces after it: in its frame before the block, or in the arena when {@link absolute}. */
    readonly facing: Offset

    /** Does it face the same way in the arena whatever way it faced, as a turn does? */
    readonly absolute: boolean

    readonly damage: number
    readonly heal: number
    readonly shield: number
    readonly statuses: readonly SheetStatus[]

    /** How many bodies it put in the battle. */
    readonly summoned: number
}

/** Whose side a target is on, from the unit playing a block. */
export type Side = "ally"|"foe"

/** What playing a block does, measured on small battles: see {@link measureBlock}. */
export interface CardSheet {
    /** The places where a foe was touched, and how. */
    readonly foe: readonly PlaceEffect[]

    /** The places where an ally was touched, and how. */
    readonly ally: readonly PlaceEffect[]

    readonly self: SelfEffect

    /** Whom the unit turns to, wherever they stand, as an aim does, none when nobody. */
    readonly turnsToward: Side|null

    /** Whom the unit goes to, wherever they stand, as a grapple does, none when nobody. */
    readonly movesToward: Side|null

    /** The longest move seen, in meters: how far it goes toward whom {@link movesToward} says. */
    readonly stride: number

    /**
     * What the unit answers once the block played, before the round ends. Measured only when the block gave
     * it something to answer with: a status, a heart, a process, a modifier or a body summoned.
     */
    readonly reactions: readonly Reaction[]
}

/** The coordinates of a move in the frame of a unit facing a way. */
export function offsetOf(move: Vector2, facing: Vector2): Offset {
    return { across: move.dot(facing.right), ahead: move.dot(facing) }
}

/** The move that coordinates in the frame of a unit facing a way stand for. */
export function vectorOf(offset: Offset, facing: Vector2): Vector2 {
    return facing.right.times(offset.across).plus(facing.times(offset.ahead))
}

/**
 * The stats of a unit that change what its blocks do, how far they move it and reach, how much they hurt and
 * heal, with the value each has for a unit with nothing.
 */
const NEUTRAL_STATS = {
    move: 1, meleeRange: 1, throwRange: 1, mobility: 1, size: 1, strength: 0, precision: 0, heal: 0,
} as const

export const REACH_STATS = Object.keys(NEUTRAL_STATS) as readonly (keyof typeof NEUTRAL_STATS)[]

/** The stats of {@link REACH_STATS} a unit has other than those of a unit with nothing. */
export type ReachStats = Partial<Record<keyof typeof NEUTRAL_STATS, number>>

/** What a sheet of a unit is measured with. */
export function reachStatsOf(unit: Unit): ReachStats {
    const stats: ReachStats = {}
    for(const name of REACH_STATS){
        const { value } = unit.stats[name]
        if(value !== NEUTRAL_STATS[name]) stats[name] = value
    }
    return stats
}

/** How far a target may stand from a measured place for what was measured there to hold, in meters. */
const NEAR = 0.75

/** The same ahead, past the grid, where the places are further apart. */
const FAR = 1.05

/** The side of the grid: places from `-REACH` to `REACH` across and ahead. */
const REACH = 3

/** Places further ahead than the grid, for what reaches far. */
export const FAR_AHEAD: readonly number[] = [5, 7, 9]

/** Where the targets stand in turn: a square grid around the unit, and a few places far ahead. */
export const PLACES: readonly Offset[] = [
    ...Array.from({ length: (REACH * 2 + 1) ** 2 }, (_, index) => ({
        across: index % (REACH * 2 + 1) - REACH, ahead: Math.floor(index / (REACH * 2 + 1)) - REACH,
    })).filter(place => place.across !== 0 || place.ahead !== 0),
    ...FAR_AHEAD.map(ahead => ({ across: 0, ahead })),
]

/** What a block did to a target at a place, as measured at the nearest one, none when nothing reaches it. */
export function effectAt(effects: readonly PlaceEffect[], place: Offset): PlaceEffect|null {
    let found: PlaceEffect|null = null
    let best = Infinity
    for(const effect of effects){
        const across = effect.place.across - place.across
        const ahead = effect.place.ahead - place.ahead
        const far = effect.place.ahead > REACH
        if(Math.abs(across) > NEAR || Math.abs(ahead) > (far ? FAR : NEAR)) continue
        const distance = across * across + ahead * ahead
        if(distance < best){
            best = distance
            found = effect
        }
    }
    return found
}

/** A sheet of a block that does nothing the trials see. */
export const EMPTY_SHEET: CardSheet = {
    foe: [], ally: [], turnsToward: null, movesToward: null, stride: 0, reactions: [],
    self: {
        move: { across: 0, ahead: 0 }, facing: { across: 0, ahead: 1 }, absolute: false,
        damage: 0, heal: 0, shield: 0, statuses: [], summoned: 0,
    },
}
