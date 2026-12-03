import { reachStatsOf } from "../../../consequence/CardSheet"
import type { CardSheet, ReachStats } from "../../../consequence/CardSheet"
import { cardKey } from "../../../consequence/cardKey"
import type { ConsequenceStore } from "../../../consequence/ConsequenceStore"
import type { Unit } from "../../../battle/Unit"
import type { Card } from "../../../card/Card"
import { ACTION } from "../../../card/CardType"
import { trees } from "../../../card/Reading"

import { chainIsValid, plainRow, rewritten, rewrites } from "./chainIsValid"
import type { RewriteStore } from "./RewriteStore"

/** What the heuristics read of a chain, one at a time: a tree that plays once rewritten, or a usable. */
export interface Block {
    /** What tells it from the others. */
    readonly key: string

    /** Its cards, in order, none for a usable. */
    readonly cards: readonly Card[]

    /** Is it an action of the queue, which takes a pass? A usable acts before the first one. */
    readonly action: boolean

    readonly sheet: CardSheet
}

/** What tells a row of cards from the others. */
export function rowKey(cards: readonly Card[]): string {
    return cards.map(cardKey).join("|")
}

/**
 * The blocks of the chains of one unit, their sheets from a store. The same tree is always the same block, so
 * what was read of it is found again by it.
 */
export class Blocks {

    /**
     * @param deck - The cards in sight of the unit, which a card drawing from them draws from.
     * @param store - What tells it what the rows holding a preparation are rewritten into.
     */
    constructor(
        public readonly unit: Unit,
        private readonly deck: readonly Card[],
        public readonly sheets: ConsequenceStore,
        private readonly store: RewriteStore,
    ){
        this.#stats = reachStatsOf(unit)
    }


    /**
     * What a row of cards plays: its preparations rewritten, every chance taken as its first option, then
     * each tree of actions that is given its inputs.
     */
    public of(cards: readonly Card[]): readonly Block[] {
        if(plainRow(cards)) return cards.map(card => this.#single(card))
        const key = rowKey(cards)
        const known = this.#rows.get(key)
        if(known) return known
        // A ROW WITHOUT A PREPARATION IS READ AS IT IS WRITTEN //
        const after = rewrites(cards)
            ? this.#rewritten.get(cards) ?? rewritten(cards, this.deck)
            : cards
        // ONE BLOCK FOR EACH TREE OF ACTIONS THAT PLAYS //
        const blocks: Block[] = []
        for(const { first, last, plays } of trees(after)){
            if(!plays || after[first].output !== ACTION) continue
            blocks.push(first === last
                ? this.#single(after[first])
                : this.tree(after.slice(first, last + 1)))
        }
        this.#rows.set(key, blocks)
        this.#rewritten.delete(cards)
        return blocks
    }

    /**
     * Does a row read whole, see {@link chainIsValid}? The rewriting of a valid one is kept until its blocks
     * are read, so they do not ask for it again.
     */
    public isValid(cards: readonly Card[]): boolean {
        if(!rewrites(cards)) return chainIsValid(cards, this.deck)
        const after = this.store.of(cards, this.deck)
        if(after) this.#rewritten.set(cards, after)
        return after !== null
    }

    /** The block of one tree of cards, already rewritten. */
    public tree(cards: readonly Card[]): Block {
        const key = rowKey(cards)
        let block = this.#trees.get(key)
        if(!block){
            block = { key, cards, action: true, sheet: this.sheets.block(cards, this.#stats) }
            this.#trees.set(key, block)
        }
        return block
    }

    /** The block of a usable of the unit, by its place on the belt: one for the usables of a name. */
    public usable(at: number): Block {
        const { usable } = this.unit.usables[at]
        let block = this.#usables.get(usable.name)
        if(!block){
            const sheet = this.sheets.usable(usable, this.#stats)
            block = { key: `usable:${usable.name}`, cards: [], action: false, sheet }
            this.#usables.set(usable.name, block)
        }
        return block
    }


    readonly #stats: ReachStats
    readonly #rows = new Map<string, readonly Block[]>()
    readonly #rewritten = new Map<readonly Card[], readonly Card[]>()
    readonly #trees = new Map<string, Block>()
    readonly #singles = new Map<Card, Block>()
    readonly #usables = new Map<string, Block>()

    /** The block of a card alone, found by the card itself, without writing its key again. */
    #single(card: Card): Block {
        let block = this.#singles.get(card)
        if(!block){
            block = this.tree([card])
            this.#singles.set(card, block)
        }
        return block
    }
}
