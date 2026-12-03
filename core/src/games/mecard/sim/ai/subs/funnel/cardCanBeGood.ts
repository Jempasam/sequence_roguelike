import type { Rng } from "../../../base/Rng"
import type { Card } from "../../../card/Card"
import { signatureOf } from "../../../card/CardChain"
import { ACTION, CARD, PREPARATION } from "../../../card/CardType"

import type { Blocks } from "./blocks"
import type { Weights } from "./FunnelParameters"
import { CardValue } from "./rules/CardValue"
import { Tally, weightsInOrder } from "./Tally"

/** What a card is worth when no tree it makes with one other card tells: a preparation, a long tree. */
const UNTOLD = 1

/** What a tree of cards is worth on its own, by what its sheet shows. */
function worth(cards: readonly Card[], blocks: Blocks, weights: Weights): number {
    const tally = new Tally()
    new CardValue().read(null, blocks.tree(cards), null, null, tally)
    return tally.score(weightsInOrder(weights))
}

/** Does a card give what another takes? */
function supplies(supplier: Card, taker: Card): boolean {
    const { input } = signatureOf(taker)
    return input !== null && (input === CARD || signatureOf(supplier).output === input)
}

/**
 * May a card be worth playing: the best of the trees it makes on its own or with one other card of some, told
 * by what their sheets show.
 */
export function cardCanBeGood(card: Card, cards: readonly Card[], blocks: Blocks, weights: Weights): number {
    if(card.output === PREPARATION) return UNTOLD
    if(card.input === null && card.output === ACTION) return worth([card], blocks, weights)
    const others = cards.filter(each => each !== card)
    const trees = card.input !== null
        ? others.filter(each => each.input === null && supplies(each, card)).map(supplier => [card, supplier])
        : others.filter(each => each.output === ACTION && supplies(card, each)).map(taker => [taker, card])
    if(trees.length === 0) return UNTOLD
    return Math.max(...trees.map(tree => worth(tree, blocks, weights)))
}

/**
 * The cards judged the best, at most `count` of them, a card taking an input kept only along with the best of
 * those that give it. All of them, the judge never asked, when there are no more than that.
 */
export function bestCards(
    cards: readonly Card[], judge: (card: Card) => number, count: number, rng: Rng,
): Card[] {
    if(cards.length <= count) return [...cards]
    const drawn = cards.map((_, at) => at)
    rng.shuffle(drawn)
    const scores = cards.map(judge)
    drawn.sort((first, second) => scores[second] - scores[first])
    const kept = new Set<number>()
    for(const at of drawn){
        if(kept.has(at)) continue
        const card = cards[at]
        const supplied = signatureOf(card).input === null
            || [...kept].some(other => supplies(cards[other], card))
        const brings = (other: number): boolean => other !== at && supplies(cards[other], card)
        const supplier = supplied ? undefined : drawn.find(brings)
        const places = supplier === undefined ? 1 : 2
        if(kept.size + places > count) continue
        kept.add(at)
        if(supplier !== undefined) kept.add(supplier)
    }
    return cards.filter((_, at) => kept.has(at))
}
