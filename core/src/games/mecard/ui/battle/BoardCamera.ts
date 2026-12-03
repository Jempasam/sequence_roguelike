import type { Point } from "../../../../engine/math"
import { Vector2 } from "../../sim/base/Vector2"
import { ARENA_SIZE } from "../../sim/run/formation"
import { SPRITE_METER } from "../look/spriteModes"

import type { WorldRect } from "./BoardView"

/** The fewest pixels of the world a meter takes, however little room the arena is given. */
export const MIN_METER = 6

/**
 * The room kept over the arena, in meters: what the sprite of a unit of the base size stands out above the
 * wall it touches.
 */
const SPRITE_HEADROOM = 0.75

/**
 * The pixels a meter takes at the whole scales of the sprites, the farthest first: those an arena is first
 * shown at.
 */
const WHOLE_METERS: readonly number[] = [SPRITE_METER, 2 * SPRITE_METER, 3 * SPRITE_METER]

/** The pixels a meter takes at the levels of zoom: the whole scales and halfway between them. */
const ZOOM_METERS: readonly number[] = [1, 1.5, 2, 2.5, 3].map(scale => scale * SPRITE_METER)

/** How far past each side of the arena the view may be moved, in meters. */
export const SCROLL_PADDING = 2

/** How fast a followed point is caught up with: the rate at which the way left to it goes, by the second. */
const FOLLOW_RATE = 6

/** How far inside what it should show in a point gone after is brought, in meters: enough to see it well. */
export const FOLLOW_PADDING = 1

/** How long going from a level of zoom to another takes, in seconds. */
export const ZOOM_TIME = 0.25

/** A point of the arena, in meters, and the point of the room, in pixels, it is to stay under. */
interface Pin {
    readonly under: Vector2
    anchor: Point
}

/**
 * A zoom on its way: the pixels a meter took when it started, how long ago that was, and what it keeps in
 * place, none once the view was pointed elsewhere.
 */
interface Zooming {
    readonly from: number
    passed: number
    pin: Pin|null
}

/** Where an arena lies: the pixels a meter takes, and its top left corner, in pixels. */
export interface Placement {
    readonly meter: number
    readonly left: number
    readonly top: number
}

/** Something told of each side of a room. */
export interface Sides {
    readonly left: boolean
    readonly top: boolean
    readonly right: boolean
    readonly bottom: boolean
}

/** The size of an arena, in meters. */
interface Size {
    readonly width: number
    readonly height: number
}

/** Is an arena larger than the plain square: one whose view goes after what is selected? */
export function isLargeArena({ width, height }: Size): boolean {
    return width > ARENA_SIZE || height > ARENA_SIZE
}

/**
 * What part of an arena shows in a room of pixels, and at what scale.
 *
 * @remarks
 * An arena shows at a level of zoom around a center, which may be moved by hand anywhere over the arena and
 * a padding around it, so every cell of it may be brought to the middle, whatever lies over the room. The
 * levels are the whole scales of the sprites and halfway between them, with before them, when the arena does
 * not fit at the first one, the whole arena and halfway to the first. It is first shown centered, at the
 * closest whole scale it fits at; an arena larger than the plain square never farther than the first, and
 * only it follows a point. Moved by hand, it follows nothing until told to again.
 */
export class BoardCamera {


    /** Was it moved by hand since it was last told to follow? It then follows nothing. */
    public get held(): boolean { return this.#held }

    /** Does it go after the points it is given: the arena last laid out is larger than the plain square. */
    public get follows(): boolean { return this.#laid && isLargeArena(this.#size) }

    /**
     * The point of the arena in the middle of the room, in meters, as last laid out: while none was asked
     * for, that which shows the arena centered, a small one with the room above it for its sprites.
     */
    public get center(): Vector2 {
        const { width, height } = this.#size
        const headroom = isLargeArena(this.#size) ? 0 : SPRITE_HEADROOM
        return this.#center ?? new Vector2(width / 2, (height - headroom) / 2)
    }

    /** The pixels a meter takes once no zoom is on its way: those of the level aimed at. */
    public get settledMeter(): number {
        return this.#levelMeter()
    }

    /**
     * Where an arena of a size lies in a room, at its level of zoom around its center.
     *
     * @param spread - How much wider its near edge shows than it is, for each share of the height of the room
     * its depth takes: none seen straight down.
     */
    public layout(size: Size, room: WorldRect, spread = 0): Placement {
        this.#size = size
        this.#room = room
        const { width, height } = size
        const tall = height + SPRITE_HEADROOM
        const across = room.right - room.left
        const down = room.bottom - room.top
        const wide = width + spread * height * across / Math.max(1, down)
        this.#fitted = Math.max(MIN_METER, Math.floor(Math.min(across / wide, down / tall)))
        this.#laid = true
        this.#place()
        return this.#placement
    }

    /**
     * The sides of a rectangle the arena goes on past: where more of it may be brought into it.
     *
     * @param room - In pixels, the room last laid out by default.
     */
    public beyond(room: WorldRect = this.#room): Sides {
        const { meter, left, top } = this.#placement
        const { width, height } = this.#size
        return {
            left: left < room.left,
            top: top < room.top,
            right: left + width * meter > room.right,
            bottom: top + height * meter > room.bottom,
        }
    }

    /** Forget where it looked and how close, for another battle. */
    public reset(): void {
        this.#laid = false
        this.#level = null
        this.#center = null
        this.#held = false
        this.#chasing = false
        this.#zooming = null
    }

    /** Look at a point of the arena, in meters, at once: a zoom on its way goes on around it. */
    public centerOn(point: Vector2): void {
        if(this.#zooming) this.#zooming.pin = null
        this.#center = point
        this.#place()
    }

    /** Stay where it is: it follows nothing until told to again. */
    public hold(): void {
        this.#held = true
        this.#chasing = false
    }

    /** Follow again what it is given, judging anew whether it is to be gone after. */
    public resume(): void {
        this.#held = false
        this.#chasing = false
    }

    /** Drag the arena by some pixels, as a hand holding it does. */
    public pan(dx: number, dy: number): void {
        this.hold()
        const pin = this.#zooming?.pin
        // A ZOOM ON ITS WAY GOES ON, WHAT IT KEEPS IN PLACE CARRIED BY THE HAND //
        if(pin){
            pin.anchor = { x: pin.anchor.x + dx, y: pin.anchor.y + dy }
            this.#place()
            return
        }
        const { meter } = this.#placement
        this.centerOn(this.center.minus(new Vector2(dx / meter, dy / meter)))
    }

    /**
     * Start going some levels closer, farther with negative steps, from the level aimed at, the point of the
     * arena under an anchor staying under it all the way: {@link advance} takes it there.
     *
     * @param anchor - A point of the room, in pixels, its middle by default.
     */
    public zoom(steps: number, anchor: Point = this.#middle()): void {
        if(steps === 0) return
        this.hold()
        const levels = this.#levels()
        const aimed = this.#levelMeter()
        const next = levels[Math.min(levels.length - 1, Math.max(0, levels.indexOf(aimed) + steps))]
        if(next === aimed) return
        const { meter, left, top } = this.#placement
        const under = new Vector2((anchor.x - left) / meter, (anchor.y - top) / meter)
        this.#level = next
        this.#zooming = { from: meter, passed: 0, pin: { under, anchor } }
        this.#place()
    }

    /** Take a zoom on its way further, by a time in seconds. */
    public advance(dt: number): void {
        const zooming = this.#zooming
        if(!zooming) return
        zooming.passed += dt
        if(zooming.passed >= ZOOM_TIME){
            this.#zooming = null
            if(zooming.pin) this.#center = this.#pinned(zooming.pin, this.#levelMeter())
        }
        this.#place()
    }

    /**
     * Go after a point, in meters, for a time in seconds, unless it is held or follows none. It stays still
     * while the point shows in a part of the room, edges included. Once the point is past an edge of that
     * part, it goes part of the way at each call, just far enough to bring the point {@link FOLLOW_PADDING}
     * inside it.
     *
     * @param clear - In pixels, the part of the room the point should show in, the whole room by default.
     */
    public follow(point: Vector2, dt: number, clear: WorldRect = this.#room): void {
        if(!this.follows || this.#held) return
        if(!this.#chasing && this.#shows(point, clear)) return
        const { meter } = this.#placement
        const across = this.#across(point)
        const pad = FOLLOW_PADDING * meter
        const within = (at: number, from: number, to: number): number => {
            const inset = Math.min(pad, (to - from) / 2)
            return Math.min(to - inset, Math.max(from + inset, at))
        }
        const aside = new Vector2(
            (across.x - within(across.x, clear.left, clear.right)) / meter,
            (across.y - within(across.y, clear.top, clear.bottom)) / meter,
        )
        const goal = this.#kept(this.center.plus(aside))
        const share = 1 - Math.exp(-dt * FOLLOW_RATE)
        this.centerOn(this.center.plus(goal.minus(this.center).times(share)))
        const way = goal.minus(this.center)
        this.#chasing = Math.hypot(way.x, way.y) * meter >= 1
    }


    /** Was an arena laid out since it was made or reset: only then is the center kept over it. */
    #laid = false
    #held = false

    /** Is it on its way to a point it went after? */
    #chasing = false

    /** The pixels a meter takes at the level chosen, none for the level an arena is first shown at. */
    #level: number|null = null

    /** The center asked for, kept in the bounds at each placing, none for the middle of the arena. */
    #center: Vector2|null = null

    #zooming: Zooming|null = null

    #size: Size = { width: 0, height: 0 }
    #room: WorldRect = { left: 0, top: 0, right: 0, bottom: 0 }

    /** The pixels a meter takes with the whole arena in the room. */
    #fitted = MIN_METER

    #placement: Placement = { meter: MIN_METER, left: 0, top: 0 }

    /** The pixels a meter takes at each level of zoom, the farthest first. */
    #levels(): readonly number[] {
        const fitted = this.#fitted
        const first = ZOOM_METERS[0]
        if(fitted >= first) return ZOOM_METERS
        const halfway = Math.round((fitted + first) / 2)
        return halfway < first ? [fitted, halfway, ...ZOOM_METERS] : [fitted, ...ZOOM_METERS]
    }

    /**
     * The pixels a meter takes at the level aimed at: for none, the closest whole one the arena fits at, or,
     * when it fits at none, the whole arena for a small one and the first one for a large one.
     */
    #levelMeter(): number {
        const first = isLargeArena(this.#size) ? ZOOM_METERS[0] : this.#fitted
        const whole = WHOLE_METERS.filter(meter => meter <= this.#fitted).at(-1) ?? first
        const level = this.#level
        if(level === null) return whole
        const levels = this.#levels()
        // A ROOM OF ANOTHER SIZE CHANGED THE WHOLE VIEW CHOSEN //
        if(levels.includes(level)) return level
        return level < ZOOM_METERS[0] ? levels[0] : whole
    }

    /**
     * The pixels a meter takes now: on its way to a level, as many times more at each moment, quickly at
     * first and gently at the end.
     */
    #shownMeter(): number {
        const aimed = this.#levelMeter()
        const zooming = this.#zooming
        if(!zooming) return aimed
        const left = 1 - zooming.passed / ZOOM_TIME
        return zooming.from * (aimed / zooming.from) ** (1 - left * left * left)
    }

    /** The center that keeps what is pinned in place, a meter taking some pixels. */
    #pinned({ under, anchor }: Pin, meter: number): Vector2 {
        const middle = this.#middle()
        return under.plus(new Vector2((middle.x - anchor.x) / meter, (middle.y - anchor.y) / meter))
    }

    /** The point of the room a point of the arena shows at, in pixels, unrounded. */
    #across({ x, y }: Vector2): Point {
        const middle = this.#middle()
        const { center } = this
        const { meter } = this.#placement
        return { x: middle.x + (x - center.x) * meter, y: middle.y + (y - center.y) * meter }
    }

    /** Does a point of the arena show in a part of the room, its edges included? */
    #shows(point: Vector2, { left, top, right, bottom }: WorldRect): boolean {
        const { x, y } = this.#across(point)
        return x >= left && x <= right && y >= top && y <= bottom
    }

    /** The middle of the room, in pixels. */
    #middle(): Point {
        const { left, top, right, bottom } = this.#room
        return { x: (left + right) / 2, y: (top + bottom) / 2 }
    }

    /** Work out where the arena lies, from the center and the level. */
    #place(): void {
        const meter = this.#shownMeter()
        const pin = this.#zooming?.pin
        const wanted = pin ? this.#pinned(pin, meter) : this.center
        const center = this.#laid ? this.#kept(wanted) : wanted
        // Left to none while at rest, so it stays centered on another arena or in another room.
        if(this.#center !== null || pin) this.#center = center
        const middle = this.#middle()
        this.#placement = {
            meter,
            left: Math.round(middle.x - center.x * meter),
            top: Math.round(middle.y - center.y * meter),
        }
    }

    /** The point of the arena and of the padding around it nearest to one, in meters. */
    #kept({ x, y }: Vector2): Vector2 {
        const { width, height } = this.#size
        return new Vector2(
            Math.min(width + SCROLL_PADDING, Math.max(-SCROLL_PADDING, x)),
            Math.min(height + SCROLL_PADDING, Math.max(-SPRITE_HEADROOM - SCROLL_PADDING, y)),
        )
    }
}
