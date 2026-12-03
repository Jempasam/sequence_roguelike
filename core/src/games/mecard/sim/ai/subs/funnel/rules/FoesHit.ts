import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** The foes the blocks before hurt, by their place among the units of the battle. */
type Hurt = readonly number[]

/** How many different foes a chain hurts: a blow on a second foe counts, one more on the same does not. */
export class FoesHit implements Rule<Hurt> {

    public start(): Hurt {
        return []
    }

    public read(before: Hurt, block: Block, world: World|null, _: unknown, tally: Tally): Hurt {
        if(!world) return before
        const { units } = world.scene.view
        const fresh: number[] = []
        for(const { unit, side, effect } of world.reached(block)){
            if(side !== "foe" || effect.damage <= 0) continue
            const index = units.indexOf(unit)
            if(!before.includes(index) && !fresh.includes(index)) fresh.push(index)
        }
        if(fresh.length === 0) return before
        tally.add("foesHit", fresh.length)
        return [...before, ...fresh]
    }

    public end(): void {}
}
