import type { Vector2 } from "../../../../base/Vector2"
import type { Arena } from "../../../../battle/Arena"

import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** How close to a wall of the arena the body of the unit must be to be cornered, in meters. */
export const CORNERED = 1

/** Is a body within {@link CORNERED} of a wall of an arena, but not through it? */
export function isCornered(arena: Arena, position: Vector2, radius: number): boolean {
    return arena.inside(position, radius) && !arena.inside(position, radius + CORNERED)
}

/** Does the chain leave the unit with its back to a wall: within a meter of it, but not through it? */
export class EndCornered implements Rule<null> {

    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        if(!world) return
        const { view, unit } = world.scene
        const cornered = isCornered(view.arena, world.pose.position, unit.radius)
        tally.add("endCornered", cornered ? 1 : 0)
    }
}
