import type { Card } from "../card/Card"
import { savedCard } from "../save/battleSave"

const IDENTITIES = new WeakMap<Card, string>()
let identities = 0

/**
 * What tells a card from the others: as it is saved, so the same card loaded anew in a copy of a battle is
 * the same. A card that cannot be saved, one neither of the catalog nor holding cards, is told by its
 * identity.
 */
export function cardKey(card: Card): string {
    try {
        return savedCard(card)
    }
    catch{
        let identity = IDENTITIES.get(card)
        if(!identity){
            identity = `\u0000${++identities}`
            IDENTITIES.set(card, identity)
        }
        return identity
    }
}
