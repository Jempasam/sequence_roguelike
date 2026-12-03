import type { Battle } from "../../../battle/Battle"
import type { Unit, UnitSpec } from "../../../battle/Unit"
import type { Card } from "../../../card/Card"
import { CardChain } from "../../../card/CardChain"

import { cardKey } from "../../cardKey"
import type { Subject } from "../../Subject"

/** A block of cards, put in the hand of its holder and committed as its chain, in their order. */
export class BlockSubject implements Subject {

    constructor(public readonly cards: readonly Card[]){}


    public key(): string {
        return `card:${this.cards.map(cardKey).join("|")}`
    }

    public equip(spec: UnitSpec): UnitSpec {
        return spec
    }

    public start(battle: Battle, holder: Unit): void {
        holder.hand.push(...this.cards)
        battle.commit(holder, new CardChain(this.cards))
    }
}
