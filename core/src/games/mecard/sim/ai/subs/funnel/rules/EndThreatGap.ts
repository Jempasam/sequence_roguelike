import type { Unit } from "../../../../battle/Unit"

import type { Blocks } from "../blocks"
import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Scene } from "../Scene"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** How far from the nearest unit guessed to attack this round the chain leaves the unit, in meters. */
export class EndThreatGap implements Rule<null> {

    /** @param blocksOf - Those of another unit, to read what it is guessed to play. */
    constructor(private readonly scene: Scene, private readonly blocksOf: (unit: Unit) => Blocks){}


    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, world: World|null, __: Candidate, tally: Tally): void {
        if(!world) return
        const { view, unit } = this.scene
        const threats = this.scene.threats(this.blocksOf).filter(({ index, block }) => {
            return view.units[index].team !== unit.team && block.sheet.foe.some(effect => effect.damage > 0)
        })
        if(threats.length === 0) return
        let gap = Infinity
        for(const { index } of threats){
            gap = Math.min(gap, world.positionOf(index).distance(world.pose.position))
        }
        tally.add("endThreatGap", gap)
    }
}
