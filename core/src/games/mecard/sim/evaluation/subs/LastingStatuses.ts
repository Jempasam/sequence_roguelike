import type { Removable } from "../../base/Observable"
import type { Team } from "../../battle/Team"
import type { Unit } from "../../battle/Unit"
import type { StatusType } from "../../status/Status"

import type { Judging, JudgeRule } from "../JudgeRule"
import { NUDGE, STATUS_SIDES } from "../weights"

/** The most rounds of a status that count in what it is worth: a longer one weighs as much as this. */
const STATUS_CAP = 5

/**
 * Weighs the status of any unit, gained while a unit of a team acts (the viewpoint at first, for its
 * usables): by how long it lasts, a bonus or a cost to that team by its polarity and whose unit it is
 * ({@link STATUS_SIDES}).
 */
export class LastingStatuses implements JudgeRule {

    /**
     * @param threshold - Rounds a status must last for the first one to count: nothing up to it, a
     * {@link NUDGE} more for each round after, up to {@link STATUS_CAP} of them.
     */
    constructor(private readonly threshold: number){}


    public plug({ battle, viewpoint }: Judging, add: (team: Team, amount: number) => void): Removable[] {
        const levels = new Map<Unit, Map<StatusType, number>>()
        for(const each of battle.units){
            levels.set(each, new Map([...each.statuses].map(([type, status]) => [type, status.level])))
        }
        let acting: Unit = viewpoint
        const gained = (holder: Unit, type: StatusType, level: number): void => {
            const held = levels.get(holder) ?? new Map<StatusType, number>()
            levels.set(holder, held)
            const before = held.get(type) ?? 0
            held.set(type, level)
            if(level <= before) return
            const side = STATUS_SIDES[holder.team === acting.team ? "ally" : "foe"]
            add(acting.team, side[type.polarity] * (this.#lasting(level) - this.#lasting(before)))
        }
        return [
            battle.signals.cardActivated.add(({ unit }) => { acting = unit }),
            battle.signals.statusAdded.add(({ unit, type, level }) => gained(unit, type, level)),
            battle.signals.statusLeveled.add(({ unit, type, level }) => gained(unit, type, level)),
        ]
    }


    /** What a status of a level lasts is worth. */
    #lasting(level: number): number {
        return NUDGE * Math.min(Math.max(level - this.threshold, 0), STATUS_CAP)
    }
}
