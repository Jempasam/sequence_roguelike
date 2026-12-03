import type { Unit } from "../../../../battle/Unit"

import type { Blocks } from "../blocks"
import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Scene } from "../Scene"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { bestReach } from "./EndReadiness"
import { standing } from "./standing"

/** How many foes have a blow, among the cards in sight, that reaches as far as where the chain ends. */
export class EndFoeReach implements Rule<null> {

    /** @param blocksOf - Those of another unit, to read how far its cards reach. */
    constructor(private readonly scene: Scene, private readonly blocksOf: (unit: Unit) => Blocks){}


    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        if(!world) return
        let reaching = 0
        for(const index of standing(world, "foe")){
            const gap = world.positionOf(index).distance(world.pose.position)
            const reach = this.#reachOf(this.scene.view.units[index])
            if(reach > 0 && gap <= reach) reaching++
        }
        tally.add("endFoeReach", reaching)
    }


    readonly #reaches = new Map<Unit, number>()

    #reachOf(unit: Unit): number {
        let reach = this.#reaches.get(unit)
        if(reach === undefined){
            reach = bestReach(this.blocksOf(unit), this.scene.view.cardsOf(unit))
            this.#reaches.set(unit, reach)
        }
        return reach
    }
}
