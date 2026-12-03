import type { Battle } from "../../../battle/Battle"
import * as Walk from "../../../battle/mecanic/walk"
import type { Unit } from "../../../battle/Unit"

import type { Stimulus } from "../../Stimulus"

/** How far on each side of the holder the way of the other starts and ends, in meters. */
const HALF_WAY = 1

/** How far in front of the middle of the holder the way goes, in meters: through its body. */
const OFFSET = 0.4

/** Another unit crossing right in front of the holder, through its body, on a move of its own. */
export class Passing implements Stimulus {

    public readonly name = "passing"

    public readonly nature = null

    public place(holder: Unit, other: Unit): void {
        const { position, direction } = holder
        other.position = position.plus(direction.times(OFFSET)).plus(direction.left.times(HALF_WAY))
        other.direction = direction.right
    }

    public trigger(battle: Battle, holder: Unit, other: Unit): void {
        Walk.move(battle, other, holder.direction.right, 2 * HALF_WAY, false, [holder])
    }
}
