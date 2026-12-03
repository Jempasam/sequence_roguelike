import type { Observer } from "../../base/Observable"
import { BATTLE_ROUND, DISTANCE } from "../../base/keywords"
import type { UnitContext } from "../../battle/Action"
import { VIOLENT_PUSH } from "../../battle/mecanic/push/keyword"
import { OUTGOING_VIOLENT_SHOVE } from "../../battle/mecanic/push/signals"
import { RoundStatus } from "../RoundStatus"
import { STATUS_LEVEL, StatusType, statusVisual } from "../Status"

/** How much farther each remaining round sends a violent push, in meters. */
export const HEAVINESS_REACH = 1

/** A heaviness: the violent pushes of the unit go farther. */
export const HEAVY = new StatusType("lourdeur", statusVisual("heavy", 0.55, 0.5, 0.45), "positive", level => new Heaviness(level), {
    description: [
        "Ses ", VIOLENT_PUSH.as("poussées violentes"), " vont de ", HEAVINESS_REACH, " ", DISTANCE, " de plus par ",
        BATTLE_ROUND, " restant (", STATUS_LEVEL, ").",
    ],
})

/** Heavy: each violent push the unit makes goes farther, by as many meters as rounds the status has left. */
export class Heaviness extends RoundStatus {


    public readonly type: StatusType = HEAVY

    protected plug({ unit }: UnitContext): Observer[] {
        return [unit.observers.of(OUTGOING_VIOLENT_SHOVE).add(going => {
            going.distance += HEAVINESS_REACH * this.level
        })]
    }
}
