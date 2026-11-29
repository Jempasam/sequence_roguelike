import { SignalKey } from "../../ObserverMap"
import type { Unit } from "../../Unit"
import type { GlideSignal } from "../relocation/signals"

/** A unit stopped on its way, and the units it ran into. */
export interface BumpSignal {
    readonly unit: Unit

    /** Every unit it touches as it stops, one at least: told together, each to be dealt with. */
    readonly struck: readonly Unit[]
}

/** A unit walked, on its own or drawn along. */
export const WALKED = new SignalKey<GlideSignal>("walked")

/** A unit ran into others on a move of its own. */
export const BUMPED = new SignalKey<BumpSignal>("bumped")

/** A unit ran into others on any move, its own or forced: the bodies in contact. */
export const COLLIDED = new SignalKey<BumpSignal>("collided")
