import * as Areas from "../../../battle/area/Areas"
import type { Battle } from "../../../battle/Battle"
import type { DamageType } from "../../../battle/DamageType"
import type { Unit } from "../../../battle/Unit"

import { placeBeside } from "../../Stimulus"
import type { Stimulus } from "../../Stimulus"

/** How many hearts a blow of a trial takes. */
export const BLOW_DAMAGE = 2

/** The radius of the area of a blow, within the body of the one it aims at. */
const AIM_RADIUS = 0.1

/** A blow at hand on the holder, from its front or from its back. */
export class Blow implements Stimulus {

    constructor(
        public readonly from: "front"|"back",
        public readonly nature: DamageType,
    ){}


    public get name(): string { return `blow:${this.from}:${this.nature.name}` }

    public place(holder: Unit, other: Unit): void {
        placeBeside(other, holder, this.from === "front" ? 1 : -1)
    }

    public trigger(battle: Battle, holder: Unit, other: Unit): void {
        battle.strike(other, Areas.circle(holder.position, AIM_RADIUS), BLOW_DAMAGE, this.nature)
    }
}
