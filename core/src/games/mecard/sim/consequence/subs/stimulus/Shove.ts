import type { Battle } from "../../../battle/Battle"
import * as Pushing from "../../../battle/mecanic/push"
import type { Unit } from "../../../battle/Unit"

import { placeBeside } from "../../Stimulus"
import type { Stimulus } from "../../Stimulus"

/** How far the shove asks the holder to go, in meters. */
export const SHOVE_DISTANCE = 2

/** A shove of the holder away from who stands in front of it. */
export class Shove implements Stimulus {

    public readonly name = "shove"

    public readonly nature = null

    public place(holder: Unit, other: Unit): void {
        placeBeside(other, holder, 1)
    }

    public trigger(battle: Battle, holder: Unit, other: Unit): void {
        const direction = holder.direction.opposite
        Pushing.shove({
            battle, by: other, target: holder, direction, distance: SHOVE_DISTANCE, atOnce: true,
        })
    }
}
