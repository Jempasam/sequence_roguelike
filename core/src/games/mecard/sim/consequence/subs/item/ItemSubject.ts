import type { UnitSpec } from "../../../battle/Unit"
import type { Item } from "../../../item/Item"

import type { Subject } from "../../Subject"

/** An item its holder carries from the start of the battle. */
export class ItemSubject implements Subject {

    constructor(public readonly item: Item){}


    public key(): string {
        return `item:${this.item.name}`
    }

    public equip(spec: UnitSpec): UnitSpec {
        return { ...spec, items: [this.item] }
    }

    public start(): void {}
}
