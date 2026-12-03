import type { SheetStatus } from "../../../../consequence/CardSheet"
import type { ConsequenceStore } from "../../../../consequence/ConsequenceStore"
import { laterChange } from "../../../../consequence/subs/status/StatusSheet"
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

/**
 * The care, the statuses and the bodies the block gives, to us and to the units standing where it reaches,
 * and what its statuses will still take in the rounds to come.
 */
export class Benefit implements Rule<null> {

    /** @param sheets - What tells what a status goes on doing. */
    constructor(private readonly sheets: ConsequenceStore){}


    public start(): null {
        return null
    }

    public read(_: null, block: Block, world: World|null, __: unknown, tally: Tally): null {
        if(!world) return null
        const { self } = block.sheet
        let allyHeal = Math.min(self.heal, missing(world.scene.unit))
        let allyShield = self.shield
        let allyStatus = statusWorth(self.statuses, "ally")
        let foeStatus = 0
        let foeDamage = 0
        let tickDamage = -this.#later(self.statuses, world.scene.unit)
        for(const { unit, side, effect } of world.reached(block)){
            if(side === "ally"){
                allyHeal += Math.min(effect.heal, missing(unit))
                allyShield += effect.shield
                allyStatus += statusWorth(effect.statuses, side)
                tickDamage -= this.#later(effect.statuses, unit)
            }
            else {
                // Healing a foe undoes the damage done to it.
                foeDamage -= Math.min(effect.heal, missing(unit))
                foeStatus += statusWorth(effect.statuses, side)
                tickDamage += this.#later(effect.statuses, unit)
            }
        }
        tally.add("allyHeal", allyHeal)
        tally.add("allyShield", allyShield)
        tally.add("allyStatus", allyStatus)
        tally.add("foeStatus", foeStatus)
        tally.add("foeDamage", foeDamage)
        tally.add("summonPlaced", self.summoned)
        tally.add("tickDamage", tickDamage)
        return null
    }

    public end(): void {}


    /** The hearts some statuses take from a unit in the rounds after the one they are put on in. */
    #later(statuses: readonly SheetStatus[], unit: Unit): number {
        let total = 0
        for(const { type, level } of statuses){
            total += laterChange(this.sheets.status(type), level).damage
        }
        return Math.min(total, unit.life)
    }
}
