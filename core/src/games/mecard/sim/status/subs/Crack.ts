import type { Observer } from "../../base/Observable"
import { BATTLE_ROUND, HEART } from "../../base/keywords"
import type { UnitContext } from "../../battle/Action"
import { VIOLENT_PUSH } from "../../battle/mecanic/push/keyword"
import { SHOCKED } from "../../battle/mecanic/push/signals"
import { RoundStatus } from "../RoundStatus"
import { STATUS_LEVEL, StatusType, statusVisual } from "../Status"

/** A crack: the shocks of a violent push take more. */
export const CRACKED = new StatusType("fêlure", statusVisual("crack", 0.8, 0.8, 0.9), "negative", level => new Crack(level), {
    description: [
        "Chaque choc d'une ", VIOLENT_PUSH.as("poussée violente"), " subie lui prend autant de ", HEART.as("cœurs"),
        " de plus que son niveau (", STATUS_LEVEL, "), pendant ce nombre de ", BATTLE_ROUND.as("rounds"), ".",
    ],
})

/**
 * Cracked: the first wound after a shock of a violent push on the unit, shoved or struck, takes as many hearts
 * more as the level of the crack.
 */
export class Crack extends RoundStatus {


    public readonly type: StatusType = CRACKED

    protected plug({ battle, unit }: UnitContext): Observer[] {
        let shocked = false
        return [
            battle.observers.of(SHOCKED).add(({ unit: mover, struck }) => {
                if(mover === unit || struck === unit) shocked = true
            }),
            unit.hearts.onIncoming.add(incoming => {
                if(!shocked) return
                shocked = false
                if(incoming.derived || incoming.amount <= 0) return
                battle.signals.notifyStatus.notify({ unit, target: this })
                incoming.amount += this.level
            }),
        ]
    }
}
