import type { Card } from "../../../card/Card"

import { rowKey } from "./blocks"
import { validRewriting } from "./chainIsValid"

/** How many rows a store keeps at most: a few tens of megabytes. */
const MOST_ROWS = 100_000

/**
 * What the rows holding a preparation are rewritten into, in memory: each is rewritten the first time it is
 * asked, then found by its cards. One is shared by every AI ({@link REWRITES}).
 *
 * @remarks
 * With no chance drawn, a rewriting must hang on the cards of the row only, and on the deck when it looks at
 * it: such a row is not kept. A preparation hanging on anything else would be given a stale result.
 */
export class RewriteStore {

    /** @param most - How many rows it keeps at most: once full, it is emptied. */
    constructor(private readonly most: number = MOST_ROWS){}


    /**
     * What a row is rewritten into, see {@link validRewriting}, none for a row that does not read whole.
     *
     * @param deck - The cards in sight of the unit playing it.
     */
    public of(cards: readonly Card[], deck: readonly Card[]): readonly Card[]|null {
        const key = rowKey(cards)
        const known = this.#rows.get(key)
        if(known !== undefined) return known
        // THE DECK IS WRAPPED TO TELL IF THE REWRITING LOOKED AT IT //
        let looked = false
        const watched = new Proxy(deck, {
            get(target, property, receiver){
                looked = true
                return Reflect.get(target, property, receiver) as unknown
            },
        })
        const after = validRewriting(cards, watched)
        if(!looked){
            if(this.#rows.size >= this.most) this.#rows.clear()
            this.#rows.set(key, after)
        }
        return after
    }

    /** How many rows it keeps. */
    public get size(): number { return this.#rows.size }


    readonly #rows = new Map<string, readonly Card[]|null>()
}

/** The rewritings every AI reads. */
export const REWRITES = new RewriteStore()
