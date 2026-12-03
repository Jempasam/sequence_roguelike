import type { Vector2 } from "../base/Vector2"
import type { Unit } from "../battle/Unit"
import type { HeartKind } from "../heart/HeartKind"
import type { Fact } from "../record/Fact"
import type { StatusType } from "../status/Status"

/** How a unit stands at one moment. */
export interface UnitState {
    readonly position: Vector2
    readonly direction: Vector2
    readonly life: number

    /** How many hearts it holds that are not empty, by kind, in the order the kinds come in its bar. */
    readonly hearts: ReadonlyMap<HeartKind, number>

    /** The kinds of status it holds. */
    readonly statuses: readonly StatusType[]
}

export function stateOf(unit: Unit): UnitState {
    const hearts = new Map<HeartKind, number>()
    for(const heart of unit.hearts.all){
        if(!heart.isEmpty) hearts.set(heart.kind, (hearts.get(heart.kind) ?? 0) + 1)
    }
    return {
        position: unit.position, direction: unit.direction, life: unit.life, hearts,
        statuses: [...unit.statuses.keys()],
    }
}

/** A unit of a trial, as it stood before the round and once it was over. */
export interface Observed {
    readonly unit: Unit
    readonly before: UnitState
    readonly after: UnitState
}

/** What a trial showed. */
export interface Observation {
    readonly holder: Observed

    /** The others of the scenario, in its order. */
    readonly others: readonly Observed[]

    /** What happened as the rounds played. */
    readonly facts: readonly Fact[]

    /** How the holder stood as each round ended, the first one first. */
    readonly ends: readonly UnitState[]

    /** How many units the battle held: before the round, once it started, once it was over. */
    readonly bodies: { readonly before: number, readonly started: number, readonly after: number }
}
