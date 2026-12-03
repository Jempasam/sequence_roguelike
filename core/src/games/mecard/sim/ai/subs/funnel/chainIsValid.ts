import type { Card } from "../../../card/Card"
import { CardChain } from "../../../card/CardChain"
import { ACTION, PREPARATION } from "../../../card/CardType"
import { playable, supplied, treeEnd } from "../../../card/Reading"

/**
 * Is a row made only of actions taking nothing? Nothing of it is then rewritten, each card is given what it
 * needs and plays: it reads as one tree for each card.
 */
export function plainRow(cards: readonly Card[]): boolean {
    return cards.every(card => card.input === null && card.output === ACTION)
}

/** Does a row rewrite itself: does it hold a preparation, the only card that rewrites a row? */
export function rewrites(cards: readonly Card[]): boolean {
    return cards.some(card => card.output === PREPARATION)
}

/**
 * Is no card of a row greyed out, read as it is written: every card given its input, and every tree headed by
 * a card that plays. It tells of a row with nothing left to rewrite.
 */
function readsAsWritten(cards: readonly Card[]): boolean {
    if(!supplied(cards).every(Boolean)) return false
    for(let first = 0; first < cards.length; first = treeEnd(cards, first) + 1){
        if(!playable(cards[first])) return false
    }
    return true
}

/**
 * A row rewritten as `resolve` does, every chance taken as its first option and nothing acting, without
 * finding what its cards give nor building their trees.
 *
 * @param deck - The cards in sight of the unit playing it.
 */
export function rewritten(cards: readonly Card[], deck: readonly Card[]): readonly Card[] {
    const chain = new CardChain(cards)
    chain.prepare(null, deck)
    return chain.cards
}

/**
 * What a row is {@link rewritten} into when it then reads whole, no preparation left and no card greyed out,
 * none otherwise.
 *
 * @param deck - The cards in sight of the unit playing it.
 */
export function validRewriting(cards: readonly Card[], deck: readonly Card[]): readonly Card[]|null {
    const after = rewritten(cards, deck)
    return !rewrites(after) && readsAsWritten(after) ? after : null
}

/**
 * Does a chain read whole: its preparations all rewritten, no card greyed out, as `checkPreparation` asks.
 * Only a row that {@link rewrites} is rewritten to tell.
 *
 * @param deck - The cards in sight of the unit playing it.
 */
export function chainIsValid(cards: readonly Card[], deck: readonly Card[]): boolean {
    if(plainRow(cards)) return true
    if(!rewrites(cards)) return readsAsWritten(cards)
    return validRewriting(cards, deck) !== null
}
