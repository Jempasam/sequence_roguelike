import * as Areas from "../../../battle/area/Areas"
import type { Battle } from "../../../battle/Battle"
import { DamageType } from "../../../battle/DamageType"
import type { Unit } from "../../../battle/Unit"

import { placeBeside } from "../../Stimulus"
import type { Stimulus } from "../../Stimulus"

import { BLOW_DAMAGE } from "./Blow"

/** The radius of the area of the blow, within the body of the one it aims at. */
const AIM_RADIUS = 0.1

/** A blow of the holder on who stands in front of it: what it deals shows what its blows carry. */
export class OwnStrike implements Stimulus {

    public readonly name = "strike"

    public readonly nature = null

    public place(holder: Unit, other: Unit): void {
        placeBeside(other, holder, 1)
    }

    public trigger(battle: Battle, holder: Unit, other: Unit): void {
        battle.strike(holder, Areas.circle(other.position, AIM_RADIUS), BLOW_DAMAGE, DamageType.PHYSICAL)
    }
}
