import type { Vector2 } from "../../../base/Vector2"
import { SignalKey, TriggerKey } from "../../ObserverMap"
import type { Unit } from "../../Unit"
import type { GlideSignal } from "../relocation/signals"

/** A unit about to be moved by another: the listeners may shorten it. */
export interface IncomingShove {
    readonly target: Unit

    /** Who moves it, none when nobody does. */
    readonly by: Unit|null

    readonly direction: Vector2

    /** How far it will be moved, in meters. */
    distance: number
}

/** A unit about to move another violently: the listeners may lengthen or shorten the way. */
export interface OutgoingViolentShove {
    readonly target: Unit

    readonly direction: Vector2

    /** How far it will move the unit, in meters. */
    distance: number
}

/** One collision of a violent push: the unit shoved, and one it ran into. */
export interface ShockSignal {
    readonly unit: Unit
    readonly struck: Unit
}

/** A unit was shoved. */
export const SHOVED = new SignalKey<GlideSignal>("shoved")

/**
 * A unit shoved violently ran into another: the two bodies in contact, before they take the damage. Told once
 * for each unit it runs into.
 */
export const SHOCKED = new SignalKey<ShockSignal>("shocked")

/** A unit is about to shove another violently, told on the one that shoves: what it hears may change the way. */
export const OUTGOING_VIOLENT_SHOVE = new TriggerKey<OutgoingViolentShove>("outgoing violent shove")

/** Another unit is about to move a unit, told on that unit: what it hears may shorten the way. */
export const INCOMING_SHOVE = new TriggerKey<IncomingShove>("incoming shove")
