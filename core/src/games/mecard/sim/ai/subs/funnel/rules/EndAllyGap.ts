import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** How far from its nearest ally the chain leaves the unit, in meters: nothing told when it has none. */
export class EndAllyGap implements Rule<null> {

    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        const nearest = world?.nearest("ally") ?? null
        if(!world || nearest === null) return
        tally.add("endAllyGap", world.positionOf(nearest).distance(world.pose.position))
    }
}
