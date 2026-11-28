import type { UnitContext } from "../../battle/Action"
import { HeartCount } from "../../battle/words"
import { BaseStatus } from "../BaseStatus"
import { STATUS_LEVEL, StatusType, statusVisual } from "../Status"

/** How many levels a dressing spends to heal a heart. */
export const DRESSING_COST = 3

/** How many hearts a dressing heals each time it spends its levels. */
export const DRESSING_HEAL = 1

/** A dressing: its levels pile up, and each time they reach a threshold they are spent to heal. */
export const DRESSED = new StatusType("pansement", statusVisual("dressing", 0.95, 0.9, 0.8), "positive", level => new Dressing(level), {
    description: [
        "Ne diminue pas avec les rounds. Dès que son niveau (", STATUS_LEVEL, ") atteint ", DRESSING_COST,
        ", perd ", DRESSING_COST, " niveaux et soigne ", new HeartCount(DRESSING_HEAL), ".",
    ],
})

/** Dressed: the levels stay until enough of them can be spent, three at a time, on a heart healed. */
export class Dressing extends BaseStatus {


    public readonly type: StatusType = DRESSED

    public init({ battle, unit }: UnitContext): void {
        this.keep(battle.signals.statusLeveled.add(({ unit: leveled, type }) => {
            if(leveled === unit && type === DRESSED) this.#spend({ battle, unit })
        }))
        this.#spend({ battle, unit })
    }

    public remove(): void {
        this.letGo()
    }


    /** Spend the levels by three, healing a heart each time, as long as there are enough of them. */
    #spend({ battle, unit }: UnitContext): void {
        while(this.level >= DRESSING_COST && unit.statuses.get(DRESSED) === this){
            battle.applyStatus(unit, DRESSED, -DRESSING_COST)
            unit.hearts.heal(DRESSING_HEAL)
        }
    }
}
