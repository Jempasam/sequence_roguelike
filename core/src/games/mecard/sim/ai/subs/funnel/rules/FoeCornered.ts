import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { isCornered } from "./EndCornered"
import { standing } from "./standing"

/** How many foes the chain leaves against a wall, for a shock in the rounds to come. */
export class FoeCornered implements Rule<null> {

    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        if(!world) return
        const { arena, units } = world.scene.view
        const cornered = standing(world, "foe").filter(index => {
            const { bounded, radius } = units[index]
            return bounded && isCornered(arena, world.positionOf(index), radius)
        })
        tally.add("foeCornered", cornered.length)
    }
}
