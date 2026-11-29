import type { Unit } from "../../../../battle/Unit"

import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { statusWorth } from "./statusWorth"

/** How many hearts a unit may get back. */
function missing(unit: Unit): number {
    return unit.hearts.all.filter(heart => heart.isEmpty).length
}

/** The care and the statuses the block gives, to us and to the units standing where it reaches. */
export class Benefit implements Rule<null> {

    public start(): null {
        return null
    }

    public read(_: null, block: Block, world: World|null, tally: Tally): null {
        if(!world) return null
        const { self } = block.sheet
        let allyHeal = Math.min(self.heal, missing(world.scene.unit))
        let allyShield = self.shield
        let allyStatus = statusWorth(self.statuses, "ally")
        let foeStatus = 0
        let foeDamage = 0
        for(const { unit, side, effect } of world.reached(block)){
            if(side === "ally"){
                allyHeal += Math.min(effect.heal, missing(unit))
                allyShield += effect.shield
                allyStatus += statusWorth(effect.statuses, side)
            }
            else {
                // Healing a foe undoes the damage done to it.
                foeDamage -= Math.min(effect.heal, missing(unit))
                foeStatus += statusWorth(effect.statuses, side)
            }
        }
        tally.add("allyHeal", allyHeal)
        tally.add("allyShield", allyShield)
        tally.add("allyStatus", allyStatus)
        tally.add("foeStatus", foeStatus)
        tally.add("foeDamage", foeDamage)
        return null
    }

    public end(): void {}
}
