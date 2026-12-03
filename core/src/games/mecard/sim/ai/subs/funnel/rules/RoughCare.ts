import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Situation } from "../situation"
import type { Tally } from "../Tally"

import { most } from "./CardValue"

/** The hearts healed and the life shielded by the blocks before. */
type Given = readonly [healed: number, shielded: number]

const NOTHING: Given = [0, 0]

/**
 * The care a chain gives to our side, for what it needs: a heal never makes more hearts than are missing over
 * the whole chain, a shield never covers more life than the side has left to lose.
 */
export class RoughCare implements Rule<Given> {

    /** @param situation - Tells what our side misses and has. */
    constructor(private readonly situation: Situation){}


    public start(): Given {
        return NOTHING
    }

    public read(given: Given, { sheet }: Block, _: unknown, __: unknown, tally: Tally): Given {
        const [healed, shielded] = given
        const heal = Math.min(
            sheet.self.heal + most(sheet.ally, effect => effect.heal), this.situation.missing - healed,
        )
        const shield = Math.min(
            sheet.self.shield + most(sheet.ally, effect => effect.shield), this.situation.allyLife - shielded,
        )
        if(heal <= 0 && shield <= 0) return given
        tally.add("roughHeal", Math.max(0, heal))
        tally.add("roughShield", Math.max(0, shield))
        return [healed + Math.max(0, heal), shielded + Math.max(0, shield)]
    }

    public end(): void {}
}
