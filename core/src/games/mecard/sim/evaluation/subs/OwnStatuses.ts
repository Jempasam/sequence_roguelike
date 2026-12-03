import type { Removable } from "../../base/Observable"
import type { Team } from "../../battle/Team"
import type { Unit } from "../../battle/Unit"
import type { Polarity, StatusType } from "../../status/Status"

import type { Judging, JudgeRule } from "../JudgeRule"
import { NUDGE } from "../weights"

/** How many {@link NUDGE} a status gained or gone up weighs, by its polarity. */
const GAINS: Readonly<Record<Polarity, number>> = { positive: 2, neutral: 1, negative: -2 }

/**
 * Weighs what the members of a team come to hold: each status gained or gone up, twice for a positive one,
 * minus twice for a negative one, and each process started for them.
 */
export class OwnStatuses implements JudgeRule {

    public plug(judging: Judging, add: (team: Team, amount: number) => void): Removable[] {
        const { battle } = judging
        const isMember = (unit: Unit): boolean => judging.members(unit.team).includes(unit)
        const levels = new Map<Unit, Map<StatusType, number>>()
        for(const each of battle.units){
            levels.set(each, new Map([...each.statuses].map(([type, status]) => [type, status.level])))
        }
        const gained = (holder: Unit, type: StatusType, level: number): void => {
            if(!isMember(holder)) return
            const held = levels.get(holder) ?? new Map<StatusType, number>()
            levels.set(holder, held)
            if(level > (held.get(type) ?? 0)) add(holder.team, NUDGE * GAINS[type.polarity])
            held.set(type, level)
        }
        return [
            battle.signals.statusAdded.add(({ unit, type, level }) => gained(unit, type, level)),
            battle.signals.statusLeveled.add(({ unit, type, level }) => gained(unit, type, level)),
            battle.signals.processStarted.add(({ unit }) => { if(isMember(unit)) add(unit.team, NUDGE) }),
        ]
    }
}
