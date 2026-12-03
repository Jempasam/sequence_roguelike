import type { Battle } from "../../../battle/Battle"
import type { Unit, UnitSpec } from "../../../battle/Unit"
import type { Card } from "../../../card/Card"
import { CardChain } from "../../../card/CardChain"
import type { StatusType } from "../../../status/Status"

import type { Subject } from "../../Subject"

/** The level a status is measured at: high enough to be seen at the level below too. */
export const MEASURED_LEVEL = 2

/** How a status is tried. */
export interface StatusTrial {
    /**
     * Put on as the round is prepared, rather than just before a stimulus is tried, once its holder played:
     * what a step takes of it is not lost then.
     */
    readonly early?: boolean

    /** What its holder plays, nothing by default. */
    readonly cards?: readonly Card[]

    /** Told the level left once its holder played its first step. */
    readonly stepped?: (level: number) => void
}

/** A status put on its holder, at the {@link MEASURED_LEVEL}. */
export class StatusSubject implements Subject {

    constructor(
        public readonly type: StatusType,
        private readonly trial: StatusTrial = {},
    ){}


    public key(): string {
        return `status:${this.type.name}`
    }

    public equip(spec: UnitSpec): UnitSpec {
        return spec
    }

    public start(battle: Battle, holder: Unit): void {
        const { early, cards, stepped } = this.trial
        if(early) battle.applyStatus(holder, this.type, MEASURED_LEVEL)
        if(stepped){
            let told = false
            holder.stepEnded.add(() => {
                if(told) return
                told = true
                stepped(holder.statuses.get(this.type)?.level ?? 0)
            })
        }
        if(!cards) return
        holder.hand.push(...cards)
        battle.commit(holder, new CardChain(cards))
    }

    public act(battle: Battle, holder: Unit): void {
        if(!this.trial.early) battle.applyStatus(holder, this.type, MEASURED_LEVEL)
    }
}
