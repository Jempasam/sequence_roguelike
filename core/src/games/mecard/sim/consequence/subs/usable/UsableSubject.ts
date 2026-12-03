import type { Battle } from "../../../battle/Battle"
import type { Unit, UnitSpec } from "../../../battle/Unit"
import { CardChain } from "../../../card/CardChain"
import { Carried } from "../../../usable/Usable"
import type { Usable } from "../../../usable/Usable"

import type { Subject } from "../../Subject"

/** A usable, alone in the belt of its holder, used with an empty chain. */
export class UsableSubject implements Subject {

    constructor(public readonly usable: Usable){}


    public key(): string {
        return `usable:${this.usable.name}`
    }

    public equip(spec: UnitSpec): UnitSpec {
        return { ...spec, usables: [new Carried(this.usable)] }
    }

    public start(battle: Battle, holder: Unit): void {
        battle.commit(holder, new CardChain())
        battle.activate(holder, holder.usables)
    }
}
