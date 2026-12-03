import type { Card } from "../../../card/Card"
import { signatureOf } from "../../../card/CardChain"
import { ACTION, CARD, PREPARATION } from "../../../card/CardType"

/**
 * Can a card play with some others: a card taking an input finds one giving it, a card giving no action finds
 * one taking it. A preparation, whose result cannot be told in advance, always may, and may be what gives or
 * takes for any other.
 *
 * @param cards - The cards it may be played with, itself among them once.
 */
export function cardIsValid(card: Card, cards: readonly Card[]): boolean {
    if(card.output === PREPARATION) return true
    const { input, output } = signatureOf(card)
    if(output === PREPARATION) return true
    const itself = cards.indexOf(card)
    const others = cards.filter((_, at) => at !== itself)
    if(others.some(each => each.output === PREPARATION)) return true
    const signatures = others.map(signatureOf)
    if(input !== null && !signatures.some(each => input === CARD || each.output === input)) return false
    return output === ACTION || signatures.some(each => each.input === output || each.input === CARD)
}
