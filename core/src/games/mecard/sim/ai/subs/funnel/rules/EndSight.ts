import { seesAll } from "../../../../battle/sight/sight"

import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { standing } from "./standing"

/**
 * How many foes the unit sees where the chain leaves it, in a battle with fog and a unit that does not see
 * all around: those within its range and its angle of sight, whatever stands between. Nothing told otherwise.
 */
export class EndSight implements Rule<null> {

    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        if(!world) return
        const { view, unit } = world.scene
        if(!view.fog || seesAll(unit)) return
        const { position, direction } = world.pose
        const half = Math.cos(unit.sightAngle / 2 * Math.PI / 180)
        let seen = 0
        for(const index of standing(world, "foe")){
            const way = world.positionOf(index).minus(position)
            const toward = way.normalized
            if(way.length - view.units[index].radius > unit.sightRange) continue
            if(unit.sightAngle >= 360 || !toward || toward.dot(direction) >= half) seen++
        }
        tally.add("endSight", seen)
    }
}
