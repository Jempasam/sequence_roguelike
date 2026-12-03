import type { Pose } from "../battle/Action"
import type { DamageType } from "../battle/DamageType"
import type { Unit } from "../battle/Unit"
import type { Card } from "../card/Card"
import type { HeartKind } from "../heart/HeartKind"
import type { Process } from "../process/Process"
import type { StatusType } from "../status/Status"
import type { Carried } from "../usable/Usable"
import type { UnitStats } from "../battle/Unit"

/** How a unit changed pose, by the mechanic that moved it. */
export type MoveWay = "walk"|"shove"|"blink"|"leap"|"teleport"|"swap"|"turn"

/** What a unit went through, or did, as a battle told it. */
export type Happening =
    | { readonly type: "moved", readonly unit: Unit, readonly way: MoveWay, readonly from: Pose, readonly to: Pose }
    | { readonly type: "damaged", readonly unit: Unit, readonly amount: number, readonly nature: DamageType }
    | { readonly type: "healed", readonly unit: Unit, readonly amount: number }
    | { readonly type: "heartsGained", readonly unit: Unit, readonly kind: HeartKind, readonly count: number }
    | { readonly type: "heartsLost", readonly unit: Unit, readonly kind: HeartKind, readonly count: number }
    | {
        readonly type: "statusSet", readonly unit: Unit, readonly status: StatusType, readonly level: number,

        /** Did the unit come to hold it, rather than see its level change? */
        readonly added: boolean,
    }
    | { readonly type: "statusRemoved", readonly unit: Unit, readonly status: StatusType }
    | { readonly type: "processStarted", readonly unit: Unit, readonly process: Process }
    | { readonly type: "modifierAdded", readonly unit: Unit, readonly stat: keyof UnitStats }
    | { readonly type: "spawned", readonly unit: Unit }
    | { readonly type: "died", readonly unit: Unit }
    | { readonly type: "cardReceived", readonly unit: Unit, readonly card: Card }
    | { readonly type: "usableUsed", readonly unit: Unit, readonly carried: Carried }

/** A happening, when it came and who is behind it. */
export type Fact = Happening & {
    /** The pass of the round it came in, 0 before the first one. */
    readonly pass: number

    /**
     * Who is behind it: the source of a wound, else the unit whose cards were last activated, none when
     * nobody is known to be.
     */
    readonly by: Unit|null
}
