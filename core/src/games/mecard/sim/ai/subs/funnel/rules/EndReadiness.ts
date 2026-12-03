import type { Card } from "../../../../card/Card"

import type { Blocks } from "../blocks"
import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { length } from "./Reach"

/** The farthest any blow of some cards reaches, in meters: 0 when none hurts. */
export function bestReach(blocks: Blocks, cards: readonly Card[]): number {
    let farthest = 0
    for(const card of cards){
        for(const effect of blocks.tree([card]).sheet.foe){
            if(effect.damage > 0) farthest = Math.max(farthest, length(effect.place))
        }
    }
    return farthest
}

/** Does the chain leave the nearest foe within the farthest blow the unit can deal, for the round to come? */
export class EndReadiness implements Rule<null> {

    /** @param reach - How far the best blow of the unit reaches, see {@link bestReach}. */
    constructor(private readonly reach: number){}


    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        const nearest = world?.nearest("foe") ?? null
        if(!world || nearest === null) return
        const gap = world.positionOf(nearest).distance(world.pose.position)
        tally.add("endReadiness", gap <= this.reach ? 1 : 0)
    }
}
