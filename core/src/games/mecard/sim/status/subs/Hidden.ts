import { ModifierKey } from "../../base/Attribute"
import { BATTLE_ROUND } from "../../base/keywords"
import type { Observer } from "../../base/Observable"
import type { UnitContext } from "../../battle/Action"
import * as Visibility from "../../battle/mecanic/visibility"
import { HIDDEN } from "../../battle/mecanic/visibility/keyword"
import { RoundStatus } from "../RoundStatus"
import { STATUS_LEVEL, StatusType, statusVisual } from "../Status"

/** Hidden: the other teams do not see the unit, until it attacks. */
export const HIDDEN_STATUS = new StatusType("caché", statusVisual("hidden", 0.65, 0.6, 0.85), "positive", level => new Hidden(level), {
    description: [
        "Tu es ", HIDDEN, " : les autres équipes ne te voient pas et rien ne te vise, mais les zones te touchent ",
        "toujours. Perdu à ta première attaque. Encore ", STATUS_LEVEL, " ", BATTLE_ROUND.as("rounds"), ".",
    ],
})

/** Hidden for as many rounds as its level, gone at the first blow of its unit, whether it touches or not. */
export class Hidden extends RoundStatus {


    public readonly type: StatusType = HIDDEN_STATUS

    protected plug(ctx: UnitContext): Observer[] {
        const { battle, unit } = ctx
        const reveal = Visibility.conceal(ctx, new ModifierKey("caché"))
        return [
            unit.attacking.add(() => battle.removeStatus(unit, HIDDEN_STATUS)),
            { remove: reveal },
        ]
    }
}
