import { SignalKey, TriggerKey } from "../../ObserverMap"
import type { Unit } from "../../Unit"

/** A unit hidden from the other teams, or no longer. */
export interface ConcealSignal {
    readonly unit: Unit
}

/** A unit coming into the sight of a team, or leaving it, told on the unit that watches for it. */
export interface SightEvent {
    /** The unit that watches. */
    readonly viewer: Unit

    /** The unit that comes into the sight of its team, or leaves it. */
    readonly unit: Unit
}

/** A unit became hidden from the other teams. */
export const CONCEALED = new SignalKey<ConcealSignal>("concealed")

/** A hidden unit is hidden no longer. */
export const REVEALED = new SignalKey<ConcealSignal>("revealed")

/** A unit came into the sight of the team of a unit watching, see `watchSight`: told on that unit. */
export const SPOTTED = new TriggerKey<SightEvent>("spotted")

/** A unit left the sight of the team of a unit watching, see `watchSight`: told on that unit. */
export const LOST_SIGHT = new TriggerKey<SightEvent>("lost sight")
