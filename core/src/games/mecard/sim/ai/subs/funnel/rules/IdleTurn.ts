import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** How little a turn must change what the unit faces, as the cosine of the angle to the foe, to be idle. */
const IDLE = 0.05

/** How many turns leave the unit no better faced toward its nearest foe than it was. */
export class IdleTurn implements Rule<null> {

    public start(): null {
        return null
    }

    public read(_: null, __: Block, world: World|null, after: World|null, tally: Tally): null {
        if(!world || !after || after.pose.direction.dot(world.pose.direction) > 0.999) return null
        const nearest = world.nearest("foe")
        if(nearest === null) return null
        const faced = (at: World): number => {
            const toward = world.positionOf(nearest).minus(at.pose.position).normalized
            return toward ? toward.dot(at.pose.direction) : 0
        }
        if(faced(after) < faced(world) + IDLE) tally.add("idleTurn", 1)
        return null
    }

    public end(): void {}
}
