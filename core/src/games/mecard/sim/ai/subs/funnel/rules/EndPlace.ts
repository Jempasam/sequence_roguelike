import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** How far from its nearest foe the chain leaves the unit. */
export class EndPlace implements Rule<null> {

    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        const nearest = world?.nearest("foe") ?? null
        if(!world || nearest === null) return
        tally.add("endDistance", world.positionOf(nearest).distance(world.pose.position))
    }
}
