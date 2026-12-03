import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Situation } from "../situation"
import type { Tally } from "../Tally"

import { most } from "./CardValue"

/**
 * What a chain does early, before the foes answer: its care and its bodies, each worth the less
 * the later the action playing it comes. A usable acts before the first action. The memory is how many
 * actions the blocks before took.
 */
export class RoughTempo implements Rule<number> {

    /** @param situation - Tells how many allies a body joins. */
    constructor(private readonly situation: Situation){}


    public start(): number {
        return 0
    }

    public read(pass: number, { sheet, action }: Block, _: unknown, __: unknown, tally: Tally): number {
        const early = 1 / (pass + 1)
        const care = sheet.self.heal + sheet.self.shield
            + most(sheet.ally, effect => effect.heal + effect.shield)
        if(care > 0) tally.add("roughEarlyCare", care * early)
        if(sheet.self.summoned > 0){
            tally.add("roughSummonEarly", sheet.self.summoned * early / (1 + this.situation.allies))
        }
        return action ? pass + 1 : pass
    }

    public end(): void {}
}
