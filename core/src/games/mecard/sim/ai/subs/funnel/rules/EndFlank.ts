import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { standing } from "./standing"

/** How close a foe must stand, in meters, for its being behind the unit to matter. */
export const FLANKING = 3

/** How many foes stand close behind the unit where the chain leaves it, facing away from them. */
export class EndFlank implements Rule<null> {

    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        if(!world) return
        const { position, direction } = world.pose
        let behind = 0
        for(const index of standing(world, "foe")){
            const way = world.positionOf(index).minus(position)
            if(way.length <= FLANKING && way.dot(direction) < 0) behind++
        }
        tally.add("endFlank", behind)
    }
}
