import type { Block } from "../blocks"
import type { Candidate } from "../candidates"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/**
 * How well the cards of a chain work together: the cards that join others into a tree, and the cards that
 * play in no block. The memory is how many cards the blocks before hold.
 *
 * @remarks
 * A preparation is rewritten into the cards it stands for, so the cards that play in no block are a least.
 */
export class Synergy implements Rule<number> {

    public start(): number {
        return 0
    }

    public read(held: number, { cards }: Block, _: unknown, __: unknown, tally: Tally): number {
        tally.add("roughTree", Math.max(0, cards.length - 1))
        return held + cards.length
    }

    public end(held: number, _: World|null, { cards }: Candidate, tally: Tally): void {
        tally.add("roughDeadCard", Math.max(0, cards.length - held))
    }
}
