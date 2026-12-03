import type { Level } from "./Level"

/** The standard form of an object: what a map source gives, what a save compares and stores. */
export interface ObjectRecord {

    /** Its stable id, the same at each generation of the world. */
    readonly id: string

    /** Its kind, which says how to rebuild it. */
    readonly kind: string

    /** Its fields, simple values only. */
    readonly fields: Readonly<Record<string, Field>>

    /** Whether it never changes (a tower): a save never compares nor stores it. */
    readonly static?: boolean
}

/** A field of a record. */
export type Field = number | string | boolean

/** What a ticking object may ask of the world. */
export interface TickContext {

    /** The level the object ticks at. */
    readonly level: Level

    /** Moves the object to another cell of its level, after the current step. */
    transfer(object: LayerObject, x: number, y: number): void

    /** A loaded object, by id: how an object reads the ones it refers to (its country, its season). */
    find(id: string): LayerObject | undefined
}

/**
 * An object of the simulation, at one level.
 *
 * @remarks
 * The world only knows its cell and its parent: its position, its shape and its rules are its own. Each kind
 * keeps its levels consistent: the state it rolls up from its children and the conversion it applies to them.
 */
export interface LayerObject<State = unknown> {

    /** Its stable id. */
    readonly id: string

    /** The id of the coarser object that owns and sums it, if any. */
    readonly parentId: string | undefined

    /** Simulates what its loaded children do not: everything when none is loaded. */
    tick(dt: number, context: TickContext): void

    /** Recomputes its state from its loaded children. */
    rollUp(children: readonly LayerObject[]): void

    /** Its state now, kept when children leave and compared when they come back. */
    snapshot(): State

    /** Brings back children frozen at `before` to its state `after`. */
    convertDown(before: State, after: State, children: readonly LayerObject[]): void

    /** Its standard form. */
    toRecord(): ObjectRecord
}
