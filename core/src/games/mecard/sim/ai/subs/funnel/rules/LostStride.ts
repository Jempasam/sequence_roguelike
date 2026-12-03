import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { length } from "./Reach"

/** The least a step must fall short by, in meters, to be counted lost. */
const NOTABLE = 0.05

/** How much of a fixed step a wall takes: what the block moves the unit by, less what it moved it by. */
export class LostStride implements Rule<null> {

    public start(): null {
        return null
    }

    public read(_: null, { sheet }: Block, world: World|null, after: World|null, tally: Tally): null {
        if(!world || !after || sheet.movesToward !== null) return null
        const lost = length(sheet.self.move) - after.pose.position.distance(world.pose.position)
        if(lost > NOTABLE) tally.add("lostStride", lost)
        return null
    }

    public end(): void {}
}
