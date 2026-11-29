import type { Vector2 } from "../../../base/Vector2"
import type { Battle } from "../../Battle"
import type { Indicator } from "../../preview/Preview"
import * as Previews from "../../preview/Previews"
import { CONTROL_COLOR, MOVE_WIDTH, NOTE_COLOR } from "../../previewColors"
import type { Unit } from "../../Unit"
import { spot, TRAVEL_SLACK } from "../walk/walk"

import type { Shove } from "./shove"
import { knockedWay } from "./violent"
import type { ViolentShove } from "./violent"

/** What a shove shows in a preview: the way the unit goes, up to where it is stopped. */
export function shoveShown(battle: Battle, { target, direction, distance, through = [] }: Shove): Indicator[] {
    if(!target.movable) return []
    const trip = spot(battle, target, target.position, direction, distance, through)
    return [Previews.arrow([target.position, trip.to], MOVE_WIDTH, CONTROL_COLOR)]
}

/**
 * What a violent push shows in a preview, nothing changed: the way of each unit of the chain, the damage where
 * each is stopped, and the units it would hurt.
 *
 * @remarks
 * The chain is played blank: each unit stands for a moment where it would stop, so the next ones meet it there,
 * then all are put back, whatever happens. Nothing is told, and nothing is hurt.
 */
export function violentShoveShown(battle: Battle, asked: ViolentShove): Indicator[] {
    const { distance, damage } = asked
    const shown: Indicator[] = []
    const hurt: Unit[] = []
    const stood = new Map<Unit, Vector2>()
    const pending = [{ unit: asked.target, direction: asked.direction, through: asked.through ?? [] }]
    try {
        for(let next = pending.shift(); next; next = pending.shift()){
            const { unit, direction, through } = next
            if(!unit.movable || stood.has(unit)) continue
            const trip = spot(battle, unit, unit.position, direction, distance, through)
            shown.push(Previews.arrow([unit.position, trip.to], MOVE_WIDTH, CONTROL_COLOR))
            stood.set(unit, unit.position)
            unit.position = trip.to
            if(trip.distance >= distance - TRAVEL_SLACK) continue
            // THE UNIT STOPPED PAYS FOR EACH COLLISION, ONCE WHEN IT RUNS INTO NO UNIT //
            const collisions = Math.max(1, trip.struck.length)
            shown.push(Previews.label(trip.to, `choc ${damage * collisions}`, NOTE_COLOR))
            hurt.push(unit)
            for(const struck of trip.struck){
                hurt.push(struck)
                pending.push({ unit: struck, direction: knockedWay(struck, trip.to, direction), through: [] })
            }
        }
    } finally {
        for(const [unit, position] of stood) unit.position = position
    }
    return [...shown, ...Previews.strike([], hurt)]
}
