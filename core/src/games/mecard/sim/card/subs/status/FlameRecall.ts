import { CARTE } from "../../../base/keywords"
import * as Family from "../../../battle/mecanic/family"
import { FIRE_ELEMENT } from "../../../element/subs/Fire"
import { BURN } from "../../../status/subs/Burn"
import type { Card } from "../../Card"
import { Rarity } from "../../Rarity"

import { ActionCard } from "../ActionCard"
import { onSelf } from "../tools/targeting"

/** How many cards a flame recall brings back. */
const RECALL_COUNT = 2

export const FLAME_RECALL = new ActionCard("Rappel de flamme", [
    "Pioche au hasard, dans ta pioche ou ta défausse, ", RECALL_COUNT, " ", CARTE.as("cartes"), " ",
    ...Family.familyText(BURN), " ou ", ...Family.familyText(FIRE_ELEMENT), ".",
], Rarity.RARE, onSelf((battle, unit) => {
    const { decks } = unit
    for(let drawn = 0; drawn < RECALL_COUNT; drawn++){
        const kept = [...decks.piles, ...decks.discards]
        const burning = Family.ofFamily(kept, BURN)
        const fitting: Card[] = [...new Set([...burning, ...Family.ofFamily(kept, FIRE_ELEMENT)])]
        const card = battle.rng.pick(fitting)
        if(!card) return
        const deck = decks.takeCard(card)
        if(deck === null) return
        if(!battle.giveCard(unit, card, deck)) decks.discard(card)
    }
}, "rappel de flamme"))
