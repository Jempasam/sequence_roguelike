import type { Battle } from "../../../battle/Battle"
import { DamageType } from "../../../battle/DamageType"
import type { Unit } from "../../../battle/Unit"
import { shotLine } from "../../../card/subs/tools/volley"

import { placeBeside } from "../../Stimulus"
import type { Stimulus } from "../../Stimulus"

import { BLOW_DAMAGE } from "./Blow"

/** How far ahead of the holder the shot is fired from, in meters. */
const DISTANCE = 3

/** A shot at the holder from ahead, which the first body on its way takes. */
export class Shot implements Stimulus {

    public readonly name = "shot"

    public readonly nature = DamageType.PHYSICAL

    public place(holder: Unit, other: Unit): void {
        placeBeside(other, holder, DISTANCE)
    }

    public trigger(battle: Battle, _: Unit, other: Unit): void {
        battle.strike(other, shotLine(battle, other, other).area, BLOW_DAMAGE, this.nature)
    }
}
