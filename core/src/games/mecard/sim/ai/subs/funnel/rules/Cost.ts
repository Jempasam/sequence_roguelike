import type { Unit } from "../../../../battle/Unit"
import { groupOf } from "../../../../card/Card"

import type { Candidate } from "../candidates"
import type { Signal } from "../FunnelParameters"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** The signals a {@link Cost} counts in, one for each thing a chain costs. */
export interface CostSignals {
    readonly cards: Signal
    readonly usables: Signal
}

/** What the chain costs: the cards that leave the hand, and the usables used. */
export class Cost implements Rule<null> {

    /** @param signals - What it counts in: each level that reads costs weighs them on its own. */
    constructor(private readonly unit: Unit, private readonly signals: CostSignals){}


    public start(): null {
        return null
    }

    public read(): null {
        return null
    }

    public end(_: null, __: World|null, { cards, usables }: Candidate, tally: Tally): void {
        tally.add(this.signals.cards, this.#spent(cards))
        tally.add(this.signals.usables, usables.length)
    }


    /** The groups played unlimited by the chain being counted, kept from one count to the next. */
    readonly #free: object[] = []

    /** How many cards of a chain leave the hand: all but the first of each group the unit plays unlimited. */
    #spent(cards: Candidate["cards"]): number {
        const free = this.#free
        free.length = 0
        let spent = 0
        for(const card of cards){
            if(this.unit.unlimited.includes(card)){
                const group = groupOf(card)
                if(!free.includes(group)){
                    free.push(group)
                    continue
                }
            }
            spent++
        }
        return spent
    }
}
