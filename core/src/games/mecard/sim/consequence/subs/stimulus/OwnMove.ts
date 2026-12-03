import type { Battle } from "../../../battle/Battle"
import * as Walk from "../../../battle/mecanic/walk"
import type { Unit } from "../../../battle/Unit"

import { placeBeside } from "../../Stimulus"
import type { Stimulus } from "../../Stimulus"

/** How far the holder walks, in meters. */
const DISTANCE = 1

/** How far ahead of the holder the other waits, out of its way. */
const AWAY = 4

/** A walk of the holder, on its own, toward its right. */
export class OwnMove implements Stimulus {

    public readonly name = "walk"

    public readonly nature = null

    public place(holder: Unit, other: Unit): void {
        placeBeside(other, holder, AWAY)
    }

    public trigger(battle: Battle, holder: Unit): void {
        Walk.move(battle, holder, holder.direction.right, DISTANCE)
    }
}
