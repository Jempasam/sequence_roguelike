import type { Vector2 } from "../../../base/Vector2"
import type { UnitContext } from "../../Action"
import type { Battle } from "../../Battle"
import type { SignalKey } from "../../ObserverMap"
import { Physics, WALL } from "../../physics/Physics"
import { COLLISION_SLACK, STRIDES_PER_SECOND } from "../../rules"
import type { Unit } from "../../Unit"
import { canMove, relocate } from "../relocation/relocate"
import type { GlideSignal } from "../relocation/signals"

import { BUMPED, COLLIDED, WALKED } from "./signals"

/** How fast a unit walks, in meters per second. */
export const WALK_SPEED = 4

/** How far short of a length a move may add up and still have gone all of it: sums of strides drift. */
export const TRAVEL_SLACK = 0.001

/** How fast a unit moved in one go is shown going, in meters per second. */
const ONE_STRIDE_SPEED = 9

/** How far a move went, and what it ran into. */
export interface Gone {
    /** How far the unit went, in meters. */
    readonly distance: number

    /**
     * Every unit the body of the unit touches as it is stopped, none for a move not stopped: what a collision
     * befalls. A unit only brushed by a move stopped by a wall is one.
     */
    readonly struck: readonly Unit[]

    /** The unit that truly stops it, one of those struck, none for none: a wall is no unit. */
    readonly obstacle: Unit|null
}

/** Where a move ended, or would end. */
export interface Trip extends Gone {
    /** Where the unit stops. */
    readonly to: Vector2
}

/** How a move that runs into nothing, as one that does not happen, went. */
const CLEAR = { struck: [], obstacle: null } as const

/**
 * Move a unit along a direction at once, as far as it goes before something is in the way: a wall, a pillar,
 * another unit. A unit that cannot move on its own, rooted, does not move unless it is forced.
 *
 * @param forced - Is it moved by another, as a push is, whatever its mobility?
 * @param through - The bodies it goes through, none by default.
 * @param told - What the move is told as, a walk by default.
 * @returns How far it went, and what it ran into.
 */
export function move(
    battle: Battle, unit: Unit, direction: Vector2, distance: number, forced = false,
    through: readonly Unit[] = [], told: SignalKey<GlideSignal> = WALKED,
): Trip {
    if(!forced && !canMove(battle, unit)) return { to: unit.position, distance: 0, ...CLEAR }
    // What others move, a push, a wind, leaves the scenery where it stands.
    if(forced && !unit.movable) return { to: unit.position, distance: 0, ...CLEAR }
    const trip = spot(battle, unit, unit.position, direction, distance, through)
    if(trip.distance < distance) battle.events.push({ type: "blocked", unit })
    const { struck } = trip
    if(!forced && struck.length > 0) battle.observers.of(BUMPED).notify({ unit, struck })
    if(struck.length > 0) battle.observers.of(COLLIDED).notify({ unit, struck })
    const shift = unit.position.distance(trip.to)
    if(shift > 0) relocate(battle, unit, trip.to, shift / ONE_STRIDE_SPEED, told)
    return trip
}

/**
 * Where the body of a unit would stop, going from a point along a direction: before the first wall,
 * pillar or other body in its way, a body taking no room going through the bodies. Changes nothing: a
 * move and its preview both ask it.
 *
 * @remarks
 * What blocks the way is tested with obstacles a little smaller than they are, so a body brushing past
 * one goes on, and a body against one can still leave it. Once blocked, the body is placed with the true
 * obstacles: it stops at their contact, at the last point where it touched nothing. A move ending inside
 * the slack is tried further: it is blocked too when going on would be, so a move made stride by stride
 * never ends one against what stops the next.
 *
 * Blocked, it runs into every unit its true body touches at the last point of its way not refused, farther
 * than where it stops: the unit that blocks it is one, as are those brushed there.
 *
 * @param through - The bodies it goes through, none by default: walls and the other bodies still block.
 */
export function spot(
    battle: Battle, unit: Unit, from: Vector2, direction: Vector2, distance: number, through: readonly Unit[] = [],
): Trip {
    // Nothing moves while the way is tried: what blocks it is read once.
    const bodies = battle.bodies
    const others = bodies.filter(body => body !== unit && !through.includes(body))
    const blockers = unit.tangible ? others : bodies.filter(body => body !== unit && !body.touchable)
    return Physics.scope(() => {
        const group = Physics.create({ bodies: blockers, arena: battle.arena })
        const { to, distance: gone, blockedAt, lastOpen } = Physics.cast(
            group, unit, from, direction, distance, unit.bounded,
        )
        if(!blockedAt || !lastOpen) return { to, distance: gone, ...CLEAR }
        const strikables = Physics.create({ bodies: others.filter(body => body.touchable) })
        const { hitbox } = unit
        // WHAT STOPS IT, WHERE IT COULD NOT STAND //
        const refused = { position: blockedAt, direction: unit.direction }
        const found = Physics.overlap(strikables, hitbox, refused, COLLISION_SLACK, false)
        // WHAT IT RUNS INTO, WHERE IT LAST PASSED //
        const passed = { position: lastOpen, direction: unit.direction }
        const struck = Physics.overlapAll(strikables, hitbox, passed)
        return { to, distance: gone, struck, obstacle: found === WALL ? null : found }
    })
}

/** The strides a move of a length of time is made of, at least one. */
export function strides(seconds: number): number {
    return Math.max(1, Math.round(seconds * STRIDES_PER_SECOND))
}

/**
 * Move a unit along a direction a little at a time, at a speed, until it has gone the whole distance or
 * something stops it. The strides are told as one move, lasting as long as they take at that speed.
 *
 * @param speed - How fast it goes, in meters per second, a walk by default.
 * @param forced - Is it moved by another, whatever its mobility?
 * @param through - The bodies it goes through, none by default.
 * @param told - What the move is told as, a walk by default.
 * @returns How far it went, and what it ran into.
 */
export function travel(
    { battle, unit }: UnitContext, direction: Vector2, distance: number, speed = WALK_SPEED, forced = false,
    through: readonly Unit[] = [], told: SignalKey<GlideSignal> = WALKED,
): Gone {
    const count = strides(distance / speed)
    const stride = distance / count
    let gone = 0
    battle.glide.start(unit, speed, told)
    try {
        for(let done = 0; done < count && unit.alive; done++){
            const moved = move(battle, unit, direction, stride, forced, through, told)
            gone += moved.distance
            if(moved.distance < stride - TRAVEL_SLACK){
                return { distance: gone, struck: moved.struck, obstacle: moved.obstacle }
            }
        }
        return { distance: gone, ...CLEAR }
    } finally {
        battle.glide.tell()
    }
}
