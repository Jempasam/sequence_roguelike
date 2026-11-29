import type { Card } from "../card/Card"
import { savedCard } from "../save/battleSave"
import type { Usable } from "../usable/Usable"

import { measureBlock, measureUsable, REACH_STATS } from "./CardSheet"
import type { CardSheet, ReachStats } from "./CardSheet"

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

/** What tells the sheets of the same thing measured with other stats apart, nothing with none. */
function statsKey(stats: ReachStats): string {
    return REACH_STATS.filter(name => stats[name] !== undefined).map(name => `@${name}=${stats[name]}`).join("")
}

/**
 * The sheets of the blocks and usables measured so far, in memory: each is measured the first time it is
 * asked, then kept. One is shared by every AI ({@link CARD_SHEETS}).
 */
export class CardSheetStore {

    /** The sheet of a block, a whole tree of cards in its order, played by a unit of some stats. */
    public of(cards: readonly Card[], stats: ReachStats = {}): CardSheet {
        const key = `card:${cards.map(cardKey).join("|")}${statsKey(stats)}`
        return this.#sheet(key, () => measureBlock(cards, stats))
    }

    public ofUsable(usable: Usable, stats: ReachStats = {}): CardSheet {
        const key = `usable:${usable.name}${statsKey(stats)}`
        return this.#sheet(key, () => measureUsable(usable, stats))
    }

    /** How many sheets it measured. */
    public get measured(): number { return this.#sheets.size }


    readonly #sheets = new Map<string, CardSheet>()

    #sheet(key: string, measure: () => CardSheet): CardSheet {
        let sheet = this.#sheets.get(key)
        if(!sheet){
            sheet = measure()
            this.#sheets.set(key, sheet)
        }
        return sheet
    }
}

/** The sheets every AI reads. */
export const CARD_SHEETS = new CardSheetStore()
