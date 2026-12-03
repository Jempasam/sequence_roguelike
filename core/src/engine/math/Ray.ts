import type { Aabb } from "./Aabb"
import { Vec3 } from "./Vec3"

/** Below this, a ray is taken as parallel to what it is tested against. */
const PARALLEL = 1e-9

/** The stretch of the ray still inside every slab seen so far, as entry and exit distances. */
const SPAN = new Float64Array(2)

/**
 * Narrow `SPAN` to the part of the ray between two parallel planes of a box.
 *
 * @returns Is some of the ray still inside?
 */
function clipSlab(origin: number, direction: number, low: number, high: number): boolean {
    if(Math.abs(direction) < PARALLEL) return origin >= low && origin <= high
    const t0 = (low - origin) / direction
    const t1 = (high - origin) / direction
    SPAN[0] = Math.max(SPAN[0], Math.min(t0, t1))
    SPAN[1] = Math.min(SPAN[1], Math.max(t0, t1))
    return SPAN[0] <= SPAN[1]
}

/**
 * A half line, from an origin along a direction. Its operations work in place, so a ray kept in a field and
 * reused every frame allocates nothing.
 *
 * @remarks
 * The intersection tests return the distance along the ray, in units of the direction's length: with a unit
 * direction, it is the distance in the world.
 */
export class Ray {


    /** Where the ray starts. */
    public readonly origin = new Vec3()

    /** Where the ray goes. Unit length, to read distances as world distances. */
    public readonly direction = new Vec3(0, 0, -1)


    /** Give the ray a new origin and a new direction. */
    public set(origin: Vec3, direction: Vec3): this {
        this.origin.copyFrom(origin)
        this.direction.copyFrom(direction)
        return this
    }

    /** The point at a distance along the ray, written to `out`. */
    public pointAt(distance: number, out: Vec3): Vec3 {
        return out.set(
            this.origin.x + this.direction.x * distance,
            this.origin.y + this.direction.y * distance,
            this.origin.z + this.direction.z * distance,
        )
    }

    /**
     * Where the ray first enters a box.
     *
     * @returns The distance along the ray, `0` if it starts inside the box, or `null` if it misses.
     */
    public intersectAabb(box: Aabb): number | null {
        SPAN[0] = 0
        SPAN[1] = Infinity
        const { origin: o, direction: d } = this
        if(!clipSlab(o.x, d.x, box.min.x, box.max.x)) return null
        if(!clipSlab(o.y, d.y, box.min.y, box.max.y)) return null
        if(!clipSlab(o.z, d.z, box.min.z, box.max.z)) return null
        return SPAN[0]
    }

    /**
     * Where the ray crosses a triangle, on either side (Möller–Trumbore).
     *
     * @returns The distance along the ray, or `null` if it misses or is parallel to the triangle.
     */
    public intersectTriangle(a: Vec3, b: Vec3, c: Vec3): number | null {
        const e1x = b.x - a.x
        const e1y = b.y - a.y
        const e1z = b.z - a.z
        const e2x = c.x - a.x
        const e2y = c.y - a.y
        const e2z = c.z - a.z
        const { x: dx, y: dy, z: dz } = this.direction
        const px = dy * e2z - dz * e2y
        const py = dz * e2x - dx * e2z
        const pz = dx * e2y - dy * e2x
        const determinant = e1x * px + e1y * py + e1z * pz
        if(Math.abs(determinant) < PARALLEL) return null
        const inverse = 1 / determinant
        const tx = this.origin.x - a.x
        const ty = this.origin.y - a.y
        const tz = this.origin.z - a.z
        const u = (tx * px + ty * py + tz * pz) * inverse
        if(u < 0 || u > 1) return null
        const qx = ty * e1z - tz * e1y
        const qy = tz * e1x - tx * e1z
        const qz = tx * e1y - ty * e1x
        const v = (dx * qx + dy * qy + dz * qz) * inverse
        if(v < 0 || u + v > 1) return null
        const t = (e2x * qx + e2y * qy + e2z * qz) * inverse
        return t >= 0 ? t : null
    }
}
