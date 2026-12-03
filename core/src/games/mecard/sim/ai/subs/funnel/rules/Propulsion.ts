import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** The hearts the shocks of the blocks before took from each unit, by its place among the units. */
type Slammed = ReadonlyMap<number, number>

/** The shocks the foes a block pushes into a wall take, never more than a foe has left. */
export class Propulsion implements Rule<Slammed> {

    public start(): Slammed {
        return new Map()
    }

    public read(before: Slammed, _: Block, world: World|null, after: World|null, tally: Tally): Slammed {
        if(!world || !after) return before
        let slammed = before
        let wallSlam = 0
        for(const { index, slam } of after.pushes.slice(world.pushes.length)){
            const unit = world.scene.view.units[index]
            if(slam <= 0 || world.sideOf(unit) !== "foe") continue
            const done = slammed.get(index) ?? 0
            const taken = Math.min(slam, unit.life - done)
            if(taken <= 0) continue
            slammed = new Map(slammed).set(index, done + taken)
            wallSlam += taken
        }
        tally.add("wallSlam", wallSlam)
        return slammed
    }

    public end(): void {}
}
