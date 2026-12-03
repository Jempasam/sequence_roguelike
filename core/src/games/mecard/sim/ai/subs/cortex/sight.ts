import type { Battle } from "../../../battle/Battle"
import type { Unit } from "../../../battle/Unit"
import type { Card } from "../../../card/Card"

import { deckChain, DeckAi } from "../../Bot"
import { handCards, known } from "../../lookaheadHelpers"

/** How a unit knows a card of another: in its chain seen, in the chain its deck gives, or in its hand. */
export const SEEN = 0
export const DEDUCED = 1
export const HELD = 2

export type Knowledge = typeof SEEN|typeof DEDUCED|typeof HELD

/** The cards a unit knows of another, in their order when they are a chain. */
export interface Known {
    readonly knowledge: Knowledge
    readonly cards: readonly Card[]
}

/** Is a unit played by the deck AI, whose chain anyone may work out? */
export function followsDeck({ controller }: Unit): boolean {
    return controller === "bot" || controller instanceof DeckAi
}

const shows = (self: Unit, other: Unit): boolean => other.team === self.team || other.stats.showChain.value

/**
 * What a unit knows of the cards of another: the chain it committed when it shows it, else the chain of its
 * deck for the deck AI, else its hand when it shows that. Nothing when none of these.
 */
export function knownOf(self: Unit, other: Unit, battle: Battle): Known {
    const committed = known(battle.planOf(other)?.cards ?? [])
    if(committed.length > 0 && shows(self, other)) return { knowledge: SEEN, cards: committed }
    if(followsDeck(other)){
        const chain = committed.length > 0 ? committed : deckChain(other, handCards(other, battle)).cards
        return { knowledge: DEDUCED, cards: known(chain) }
    }
    const open = other.team === self.team || other.stats.showHand.value
    return { knowledge: HELD, cards: open ? handCards(other, battle) : [] }
}

/** A battle as a unit may know it, with the unit in it. */
export interface Sighted {
    readonly unit: Unit
    readonly view: Battle
}

/**
 * A view of a decision with what the other teams keep to themselves taken away: the chains they do not show
 * and the hands they do not show. Those of the deck AI stay, their chain being worked out from them. The view
 * given is returned as it is when nothing is to be taken, else it is left as it is and a copy returned.
 *
 * @param seed - What the shuffles of the copy are drawn from.
 */
export function inSight(unit: Unit, view: Battle, seed: () => number): Sighted {
    const closedHands: number[] = []
    const withdrawn: number[] = []
    view.units.forEach((other, index) => {
        if(other.team === unit.team || !other.alive || followsDeck(other)) return
        if(!other.stats.showChain.value && (view.planOf(other)?.cards.length ?? 0) > 0) withdrawn.push(index)
        if(!other.stats.showHand.value && known(other.hand).length > 0) closedHands.push(index)
    })
    if(closedHands.length === 0 && withdrawn.length === 0) return { unit, view }
    const copy = view.clone()
    const seen = copy.units[view.units.indexOf(unit)]
    copy.secretize(seen, { closedHands, withdrawn, seed: seed() })
    return { unit: copy.units[view.units.indexOf(unit)], view: copy }
}
