import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/**
 * How far from its nearest foe the chain leaves the unit, and how much it ends facing it: 1 right toward it,
 * -1 its back to it.
 */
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
        const way = world.positionOf(nearest).minus(world.pose.position)
        tally.add("endDistance", way.length)
        tally.add("endFacing", way.normalized?.dot(world.pose.direction) ?? 0)
    }
}
