import { Camera } from "../../../../../engine/gpu"
import type { Point, Vec3 } from "../../../../../engine/math"

import type { WorldRect } from "../BoardView"

/** How high over the ground the eye looks from, from level (0) to straight down (π / 2). */
export const ARENA_ELEVATION = Math.PI / 3

/** The vertical field of view of the tilted eye, in radians. */
const ARENA_FOV = 0.5

/**
 * How much wider the near edge of a ground shows than it is, for each share of the height of the room its
 * depth takes: what an arena fitted to a room leaves aside.
 */
export const ARENA_SPREAD = Math.tan(ARENA_FOV / 2) * Math.cos(ARENA_ELEVATION)

/** How far in front of and behind its focal plane the eye sees, as shares of its distance to it. */
const NEAR_SHARE = 0.6
const FAR_SHARE = 1.5

/**
 * How the ground of an arena is seen: its plane, in pixels of the world as the camera of the board lays it,
 * onto the pixels of the world, the middle of a room staying where it is.
 *
 * @remarks
 * The eye stands south of that middle and above, and looks north: `x` goes right, `y` down the ground and `z`
 * up. Looked straight down, a point of the ground is where it lies, as in a flat view.
 */
export class ArenaProjection {


    private constructor(
        private readonly room: WorldRect,

        /** How high over the ground the eye looks from, in radians. */
        public readonly elevation: number,

        private readonly fov: number,
    ){
        this.#cos = fov === 0 ? 0 : Math.cos(elevation)
        this.#sin = fov === 0 ? 1 : Math.sin(elevation)
        this.#middle = { x: (room.left + room.right) / 2, y: (room.top + room.bottom) / 2 }
        this.#distance = fov === 0 ? Infinity : (room.bottom - room.top) / 2 / Math.tan(fov / 2)
    }

    /** The view straight down: every point stays where it is. */
    public static flat(room: WorldRect): ArenaProjection {
        return new ArenaProjection(room, Math.PI / 2, 0)
    }

    /** The view from the south, tilted. */
    public static tilted(room: WorldRect): ArenaProjection {
        return new ArenaProjection(room, ARENA_ELEVATION, ARENA_FOV)
    }


    /** Is it the view straight down? */
    public get isFlat(): boolean { return this.fov === 0 }

    /** How many times larger than on the focal plane something at a point of the world shows. */
    public scaleAt(y: number, z = 0): number {
        if(this.isFlat) return 1
        const toward = (y - this.#middle.y) * this.#cos + z * this.#sin
        return this.#distance / Math.max(1, this.#distance - toward)
    }

    /** Where a point of the world shows, `z` pixels over the ground. */
    public toScreen(x: number, y: number, z = 0): Point {
        if(this.isFlat) return { x, y }
        const middle = this.#middle
        const scale = this.scaleAt(y, z)
        const down = (y - middle.y) * this.#sin - z * this.#cos
        return { x: middle.x + (x - middle.x) * scale, y: middle.y + down * scale }
    }

    /** The point of the ground that shows at a point of the screen. */
    public toGround(x: number, y: number): Point {
        if(this.isFlat) return { x, y }
        const middle = this.#middle
        const d = this.#distance
        const down = y - middle.y
        const along = down * d / Math.max(1e-6, d * this.#sin + down * this.#cos)
        return { x: middle.x + (x - middle.x) * (d - along * this.#cos) / d, y: middle.y + along }
    }

    /** Write the way from a point of the world to the eye. */
    public toEyeInto(x: number, y: number, z: number, out: Vec3): Vec3 {
        if(this.isFlat) return out.set(0, 0, 1)
        const middle = this.#middle
        const d = this.#distance
        return out.set(middle.x - x, middle.y + d * this.#cos - y, d * this.#sin - z)
    }

    /** The camera of a texture as large as the room, whose pixels are those of the screen over the room. */
    public camera(): Camera {
        const { left, top, right, bottom } = this.room
        const camera = new Camera(Math.max(1, right - left), Math.max(1, bottom - top))
        camera.position.set(this.#middle.x, this.#middle.y, 0)
        if(this.isFlat) return camera
        camera.fov = this.fov
        camera.rotation.setEulerZXY(0, this.elevation - Math.PI / 2)
        camera.depthNear = this.#distance * NEAR_SHARE
        camera.depthFar = this.#distance * FAR_SHARE
        return camera
    }


    readonly #cos: number
    readonly #sin: number
    readonly #middle: Point
    readonly #distance: number
}
