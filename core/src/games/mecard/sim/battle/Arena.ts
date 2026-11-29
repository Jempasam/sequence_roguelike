import { Vector2 } from "../base/Vector2"
import type { Visual } from "../base/Visual"
import type { ArenaTemplate } from "../arena/ArenaTemplate"

/** A round pillar of stone: where one stands and how wide it is, to be set up in a battle. */
export interface Pillar {
    readonly center: Vector2

    /** Its radius, in meters. */
    readonly radius: number
}

/**
 * The room a battle is fought in: its size in meters. Positions are free: the grid drawn on the floor is a
 * ruler for the eye, not a constraint. What stands in it, pillars included, is made of units.
 */
export class Arena {


    constructor(
        /** Its width, in meters. */
        public readonly width: number,

        /** Its height, in meters. */
        public readonly height: number,

        /** Its shape when it is not the whole box, none for a plain rectangle. */
        public readonly template: ArenaTemplate|null = null,

        /** How it looks, a key of a picture that nothing here resolves, none to draw it from its shape. */
        public readonly look: Visual|null = null,
    ){}

    /** An arena of the shape a template draws, its box that of the floor. */
    public static shaped(template: ArenaTemplate, look: Visual|null = null): Arena {
        return new Arena(template.width, template.height, template, look)
    }


    /** Does a disc of a radius around a point lie within the walls? */
    public inside(point: Vector2, radius = 0): boolean {
        if(this.template) return this.template.holds(point, radius)
        return point.x - radius >= 0 && point.y - radius >= 0
            && point.x + radius <= this.width && point.y + radius <= this.height
    }

    /** The closest point to another where a disc of a radius lies within the walls. */
    public clamped(point: Vector2, radius: number): Vector2 {
        if(this.template) return this.template.nearest(point, radius)
        const x = Math.min(this.width - radius, Math.max(radius, point.x))
        const y = Math.min(this.height - radius, Math.max(radius, point.y))
        return new Vector2(x, y)
    }

    /** Does a disc of a radius around a point cross a wall? */
    public solid(point: Vector2, radius: number): boolean {
        return !this.inside(point, radius)
    }
}
