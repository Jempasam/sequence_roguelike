import type { Biome } from "../world/ChunkTerrain"

/** The rules that place one sort of object in the world, and what it is once there. */
export interface ObjectKind {
    /** The name of the kind. */
    readonly id: string

    /** A number for the kind that is never changed: it is mixed into the hash that places the objects. */
    readonly index: number

    /** How likely a candidate spot is to hold one, by biome: a biome left out never has one. */
    readonly chance: Readonly<Partial<Record<Biome, number>>>

    /** How many spots are tried in a chunk. With the chances, it makes the density. */
    readonly attempts: number

    /** The nearest two objects of this kind are to each other, in metres, from center to center. */
    readonly spacing: number

    /** The steepest ground it stands on, rise over a metre. */
    readonly maxSlope: number

    /** The smallest and largest size, as a factor. */
    readonly minScale: number
    readonly maxScale: number

    /** The solid body of the object at scale 1: a cylinder on the ground. A radius of 0 is not solid. */
    readonly radius: number
    readonly height: number

    /** Can the player act on it? */
    readonly interactive: boolean
}

/** One object of the world, placed. */
export interface ObjectInstance {
    /** A name for it that stays the same: the chunk and its place in the chunk. */
    readonly id: string
    readonly kind: ObjectKind
    readonly x: number
    readonly y: number
    readonly z: number
    readonly scale: number

    /** The way it faces, around z, in radians. */
    readonly yaw: number

    /** A number from 0 to 1 that varies one object from another of its kind. */
    readonly variant: number
}
