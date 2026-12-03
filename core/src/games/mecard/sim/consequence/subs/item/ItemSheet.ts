import type { UnitStats } from "../../../battle/Unit"
import type { Item } from "../../../item/Item"
import type { StatusType } from "../../../status/Status"

import type { Offset } from "../../CardSheet"
import type { Reaction } from "../../Reaction"

/** What a round where nobody acts does to a unit. */
export interface RoundEffect {
    /** The life it loses, below 0 for life it gets back. */
    readonly lost: number

    /** Where it is moved, in the frame of the holder as the round starts. */
    readonly move: Offset

    /** Does it come to face another way? */
    readonly turned: boolean

    /** The kinds of status it ends the round holding. */
    readonly statuses: readonly StatusType[]
}

/** What carrying an item does, measured on small battles: see {@link measureItem}. */
export interface ItemSheet {
    readonly item: Item

    /** What its holder answers. */
    readonly reactions: readonly Reaction[]

    /** The stats of its holder it changes, with the value they take. */
    readonly stats: Readonly<Partial<Record<keyof UnitStats, number|boolean>>>

    /** What a round does by itself: to the holder, to a foe standing close, and the cards received. */
    readonly round: { readonly holder: RoundEffect, readonly foe: RoundEffect, readonly cards: number }
}
