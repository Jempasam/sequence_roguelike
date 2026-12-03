import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { FLANKING } from "./EndFlank"
import { standing } from "./standing"

/** How many foes close by the chain leaves the unit behind the back of. */
export class EndBehind implements Rule<null> {

    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        if(!world) return
        let behind = 0
        for(const index of standing(world, "foe")){
            const way = world.pose.position.minus(world.positionOf(index))
            const { direction } = world.scene.poseAt(index, world.pass)
            if(way.length <= FLANKING && way.dot(direction) < 0) behind++
        }
        tally.add("endBehind", behind)
    }
}
