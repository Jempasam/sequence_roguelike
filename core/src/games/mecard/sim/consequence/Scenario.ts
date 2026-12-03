import type { Vector2 } from "../base/Vector2"
import type { Pillar } from "../battle/Arena"
import type { StatBases } from "../battle/Unit"
import type { Heart } from "../heart/Heart"

/** A body of a small battle, as it enters it. */
export interface Body {
    readonly name: string

    /** The name of its team: the bodies naming the same one are allies. */
    readonly team: string

    readonly position: Vector2
    readonly direction: Vector2

    /** Its hearts, made for this battle alone. */
    readonly hearts: readonly Heart[]

    /** The bases of its stats that are not those of any unit. */
    readonly bases?: Partial<StatBases>
}

/** A small battle a subject is tried in, in a square arena. */
export interface Scenario {
    /** The side of the arena, in meters. */
    readonly arena: number

    /** Who holds the subject tried. */
    readonly holder: Body

    /** The others, which do nothing of their own, entering after the holder in their order. */
    readonly others: readonly Body[]

    /** The pillars standing in the arena, none by default. */
    readonly pillars?: readonly Pillar[]
}
