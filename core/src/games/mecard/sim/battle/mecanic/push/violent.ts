import type { Vector2 } from "../../../base/Vector2"
import { DamageType } from "../../DamageType"
import type { Unit } from "../../Unit"

import { shove } from "./shove"
import { OUTGOING_VIOLENT_SHOVE, SHOCKED } from "./signals"
import type { Shove, Shoved } from "./shove"

/** What a violent push asks. */
export interface ViolentShove extends Shove {
    /** How many hearts each collision takes, of each of the units it brings together. */
    readonly damage: number
}

/**
 * The way a unit goes off when a body stopped at a point runs into it: against the normal of its shape there,
 * along the line between the middles for two discs, so a hit off center sends it aside, as a billiard ball.
 *
 * @param at - Where the body that runs into it stands.
 * @param direction - The way that body was going: kept when the two share their middle.
 */
export function knockedWay(struck: Unit, at: Vector2, direction: Vector2): Vector2 {
    return struck.hitbox.normal(struck, at)?.opposite ?? direction
}

/**
 * Shove a unit violently: stopped short, it collides with every unit it runs into, each collision taking the
 * damage from both, and those are then shoved violently in turn, as far, the way {@link knockedWay} gives,
 * and so on. Stopped by a wall or a pillar alone, it takes the damage once. A unit that died, cannot be
 * moved, or was shoved already is not shoved again. The bodies the first unit goes through are its own: the
 * others go through nothing. The ways the next ones go are read before the damage, whose reactions may move
 * anyone.
 *
 * @returns How the shove of the first unit went.
 */
export function shoveViolently(wanted: ViolentShove): Shoved {
    const going = { target: wanted.target, direction: wanted.direction, distance: wanted.distance }
    wanted.by.observers.of(OUTGOING_VIOLENT_SHOVE).notify(going)
    const asked: ViolentShove = { ...wanted, distance: going.distance }
    const { target, by, damage } = asked
    const first = shove(asked)
    const shoved = new Set<Unit>([target])
    // THE UNITS SHOVED, DEALT WITH IN THE ORDER THEY WERE //
    const pending = [{ current: target, direction: asked.direction, outcome: first }]
    for(let next = pending.shift(); next; next = pending.shift()){
        const { current, direction, outcome } = next
        if(!outcome.stopped) continue
        const hits = outcome.struck.map(struck => {
            return { struck, way: knockedWay(struck, current.position, direction) }
        })
        if(hits.length === 0) current.hearts.damage(damage, DamageType.PHYSICAL, by)
        for(const { struck } of hits){
            asked.battle.observers.of(SHOCKED).notify({ unit: current, struck })
            current.hearts.damage(damage, DamageType.PHYSICAL, by)
            struck.hearts.damage(damage, DamageType.PHYSICAL, by)
        }
        for(const { struck, way } of hits){
            if(!struck.alive || !struck.movable || shoved.has(struck)) continue
            shoved.add(struck)
            const gone = shove({ ...asked, target: struck, direction: way, through: [] })
            pending.push({ current: struck, direction: way, outcome: gone })
        }
    }
    return first
}
