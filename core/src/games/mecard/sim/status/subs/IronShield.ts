import type { Observer } from "../../base/Observable"
import { BATTLE_ROUND, DISTANCE, UNIT } from "../../base/keywords"
import type { UnitContext } from "../../battle/Action"
import { DamageType } from "../../battle/DamageType"
import * as Pushing from "../../battle/mecanic/push"
import { VIOLENT_PUSH } from "../../battle/mecanic/push/keyword"
import { PUSH_DAMAGE } from "../../battle/mecanic/push/shove"
import { RoundStatus } from "../RoundStatus"
import { STATUS_LEVEL, StatusType, statusVisual } from "../Status"

/** How far an iron shield sends a unit that wounds its bearer, in meters. */
export const IRON_SHIELD_SHOVE = 2

/** An iron shield: each unit that wounds the bearer is shoved violently away from it, for some rounds. */
export const IRON_SHIELDED = new StatusType("bouclier de fer", statusVisual("iron_shield", 0.68, 0.7, 0.8), "positive", level => new IronShield(level), {
    description: [
        "Une ", UNIT, " qui la blesse est ", VIOLENT_PUSH.as("poussée violemment"), " de ", IRON_SHIELD_SHOVE, " ",
        DISTANCE, ", loin d'elle (choc : ", PUSH_DAMAGE, " ", DamageType.PHYSICAL, "), pendant ", STATUS_LEVEL, " ",
        BATTLE_ROUND.as("rounds"), ".",
    ],
})

/** Iron shielded: the author of each wound the unit takes is shoved violently away from it. */
export class IronShield extends RoundStatus {


    public readonly type: StatusType = IRON_SHIELDED

    protected plug({ battle, unit }: UnitContext): Observer[] {
        let shoving = false
        return [battle.signals.damaged.add(({ unit: hurt, source }) => {
            if(hurt !== unit || !source || source === unit || shoving || !source.alive) return
            const away = source.position.minus(unit.position).normalized
            if(!away) return
            shoving = true
            try {
                battle.signals.notifyStatus.notify({ unit, target: this })
                Pushing.shoveViolently({
                    battle, by: unit, target: source, direction: away, distance: IRON_SHIELD_SHOVE,
                    damage: PUSH_DAMAGE,
                })
            } finally {
                shoving = false
            }
        })]
    }
}
