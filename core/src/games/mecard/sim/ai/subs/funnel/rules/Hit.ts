import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** The life the block takes from the units standing where it reaches, foes and allies. */
export class Hit implements Rule<null> {

    public start(): null {
        return null
    }

    public read(_: null, block: Block, world: World|null, tally: Tally): null {
        let foeDamage = 0
        let allyDamage = block.sheet.self.damage
        for(const { unit, side, effect } of world?.reached(block) ?? []){
            const taken = Math.min(effect.damage, unit.life)
            if(side === "foe") foeDamage += taken
            else allyDamage += taken
        }
        tally.add("foeDamage", foeDamage)
        tally.add("allyDamage", allyDamage)
        return null
    }

    public end(): void {}
}
