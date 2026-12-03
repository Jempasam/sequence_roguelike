import { Vector2 } from "../base/Vector2"
import type { Visual } from "../base/Visual"
import type { ArenaShape } from "../arena/ArenaShape"

import type { Pose } from "./Action"
import type { Hitbox } from "./hitbox/Hitbox"

/** A round pillar of stone: where one stands and how wide it is, to be set up in a battle. */
export interface Pillar {
    readonly center: Vector2

    /** Its radius, in meters. */
    readonly radius: number
}

/** A wall of an arena: a body that never moves, which stops steps, shots and sight. */
export interface Wall extends Pose {
    readonly hitbox: Hitbox
}

/**
 * The room a battle is fought in: its size in meters, and the walls of its shape. Positions are free:
 * the grid drawn on the floor is a ruler for the eye, not a constraint. What else stands in it, pillars
 * included, is made of units.
 */
export class Arena {


    /** The walls along the sides of its shape, none for a plain rectangle, whose box holds all. */
    public readonly walls: readonly Wall[]

    constructor(
        /** Its width, in meters. */
        public readonly width: number,

        /** Its height, in meters. */
        public readonly height: number,

        /** Its shape when it is not the whole box, none for a plain rectangle. */
        public readonly shape: ArenaShape|null = null,

        /** How it looks, a key of a picture that nothing here resolves, none to draw it from its shape. */
        public look: Visual|null = null,
    ){
        this.walls = shape?.walls() ?? []
    }

    /** An arena of a shape, its box that of the outline of the floor. */
    public static shaped(shape: ArenaShape, look: Visual|null = null): Arena {
        return new Arena(shape.width, shape.height, shape, look)
    }


    /** Does a disc of a radius around a point lie within the walls? */
    public inside(point: Vector2, radius = 0): boolean {
        if(this.shape) return this.shape.holds(point, radius)
        return !this.crossesEdges(point, radius)
    }

    /** The closest point to another where a disc of a radius lies within the walls. */
    public clamped(point: Vector2, radius: number): Vector2 {
        if(this.shape) return this.shape.nearest(point, radius)
        const x = Math.min(this.width - radius, Math.max(radius, point.x))
        const y = Math.min(this.height - radius, Math.max(radius, point.y))
        return new Vector2(x, y)
    }

    /** Does a disc of a radius around a point cross an edge of the box, whatever stands inside it? */
    public crossesEdges(point: Vector2, radius: number): boolean {
        return point.x - radius < 0 || point.y - radius < 0
            || point.x + radius > this.width || point.y + radius > this.height
    }
}
