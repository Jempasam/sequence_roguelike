import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { standing } from "./standing"

/** How close a foe must stand, from the middle of the unit, to crowd it, in meters. */
export const CROWDED = 1.5

/** How many foes stand close around the unit where the chain leaves it, not only the nearest one. */
export class EndCrowd implements Rule<null> {

    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        if(!world) return
        const { position } = world.pose
        let crowd = 0
        for(const index of standing(world, "foe")){
            if(world.positionOf(index).distance(position) <= CROWDED) crowd++
        }
        tally.add("endCrowd", crowd)
    }
}
