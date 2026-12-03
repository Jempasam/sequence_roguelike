import { CARTE } from "../../../base/keywords"
import * as Family from "../../../battle/mecanic/family"
import type { Card } from "../../Card"
import { Rarity } from "../../Rarity"

import { RewriteCard } from "../composite/RewriteCards"

/** How akin a card of the chain has to be to the card on the right of a mould to become it. */
const MOULD_KINSHIP = 2

/** How akin a card of the hand has to be to the card on the right of a rally to be copied. */
const RALLY_KINSHIP = 3

/** Does a card take and give what another does, and is it akin enough to it? Never to itself. */
function resembles(card: Card, model: Card, shared: number): boolean {
    if(card === model) return false
    if(card.input !== model.input || card.output !== model.output) return false
    return Family.isKin(card, model, shared)
}

/**
 * The card on its right kept, and the cards of the chain not read yet that take and give the same and are
 * akin to it turned into it.
 */
export const MOULD: Card = new RewriteCard("Moule", [
    "Fin de préparation : les ", CARTE.as("cartes"), " de ta chaîne qui prennent et donnent la même chose que la ",
    CARTE, " qui la suit et sont ", ...Family.kinText(MOULD_KINSHIP), " avec elle deviennent cette carte.",
], Rarity.RARE, (_ctx, spot) => {
    if(!spot.next) return { cards: [], consumed: 0, acting: false }
    return { cards: [spot.next], consumed: 1, acting: true }
}, ({ battle, unit, spot }) => {
    const model = spot.next
    if(model) battle.rewriteChain(unit, card => resembles(card, model, MOULD_KINSHIP), model)
})

/**
 * The card on its right kept, and a copy of each card of the hand akin to it put at the end of the chain.
 */
export const RALLY: Card = new RewriteCard("Ralliement", [
    "Fin de préparation : ajoute à la fin de ta chaîne une copie de chaque ", CARTE, " de ta main ",
    ...Family.kinText(RALLY_KINSHIP), " avec la ", CARTE, " qui la suit.",
], Rarity.RARE, (_ctx, spot) => {
    if(!spot.next) return { cards: [], consumed: 0, acting: false }
    return { cards: [spot.next], consumed: 1, acting: true }
}, ({ battle, unit, spot }) => {
    const model = spot.next
    if(!model) return
    battle.appendToChain(unit, Family.kinOf(unit.hand, model, RALLY_KINSHIP))
})
