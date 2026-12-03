import { Vec3 } from "./Vec3"

/**
 * A box aligned with the axes, given by its two opposite corners. Its operations work in place, so a box
 * kept in a field and reused every frame allocates nothing.
 *
 * @remarks
 * A new box is empty: its `min` is above its `max`, so growing it around the first point gives exactly that
 * point.
 */
export class Aabb {


    /** The corner with the smallest coordinates. */
    public readonly min = new Vec3(Infinity, Infinity, Infinity)

    /** The corner with the largest coordinates. */
    public readonly max = new Vec3(-Infinity, -Infinity, -Infinity)


    /** Give the box new corners. */
    public set(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): this {
        this.min.set(minX, minY, minZ)
        this.max.set(maxX, maxY, maxZ)
        return this
    }

    /** Become empty, so that it contains nothing and the next point grows it from scratch. */
    public clear(): this {
        return this.set(Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity)
    }

    /** Take the corners of another box. */
    public copyFrom(other: Aabb): this {
        this.min.copyFrom(other.min)
        this.max.copyFrom(other.max)
        return this
    }

    /** A new box with the same corners. */
    public clone(): Aabb {
        return new Aabb().copyFrom(this)
    }

    /** Contains it nothing, because it was never given a point? */
    public get isEmpty(): boolean {
        return this.min.x > this.max.x || this.min.y > this.max.y || this.min.z > this.max.z
    }


    //// Growing ////

    /** Grow just enough to contain a point. */
    public expandToPoint(x: number, y: number, z: number): this {
        this.min.set(Math.min(this.min.x, x), Math.min(this.min.y, y), Math.min(this.min.z, z))
        this.max.set(Math.max(this.max.x, x), Math.max(this.max.y, y), Math.max(this.max.z, z))
        return this
    }

    /** Grow just enough to contain another box. An empty box adds nothing. */
    public union(other: Aabb): this {
        if(other.isEmpty) return this
        return this.expandToPoint(other.min.x, other.min.y, other.min.z)
            .expandToPoint(other.max.x, other.max.y, other.max.z)
    }

    /** Grow by a margin on every side. */
    public inflate(margin: number): this {
        this.min.set(this.min.x - margin, this.min.y - margin, this.min.z - margin)
        this.max.set(this.max.x + margin, this.max.y + margin, this.max.z + margin)
        return this
    }


    //// Queries ////

    /** Is a point inside the box, edges included? */
    public containsPoint(x: number, y: number, z: number): boolean {
        return x >= this.min.x && x <= this.max.x
            && y >= this.min.y && y <= this.max.y
            && z >= this.min.z && z <= this.max.z
    }

    /** Do the two boxes share at least a point? Boxes only touching count. */
    public intersects(other: Aabb): boolean {
        return this.min.x <= other.max.x && this.max.x >= other.min.x
            && this.min.y <= other.max.y && this.max.y >= other.min.y
            && this.min.z <= other.max.z && this.max.z >= other.min.z
    }

    /** The point of the box closest to another point, written to `out`. */
    public closestPoint(point: Vec3, out: Vec3): Vec3 {
        return out.set(
            Math.min(Math.max(point.x, this.min.x), this.max.x),
            Math.min(Math.max(point.y, this.min.y), this.max.y),
            Math.min(Math.max(point.z, this.min.z), this.max.z),
        )
    }

    /** The center of the box, written to `out`. */
    public centerInto(out: Vec3): Vec3 {
        return out.set(
            (this.min.x + this.max.x) / 2,
            (this.min.y + this.max.y) / 2,
            (this.min.z + this.max.z) / 2,
        )
    }

    /** Does the other box have exactly the same corners? */
    public equals(other: Aabb): boolean {
        return this.min.equals(other.min) && this.max.equals(other.max)
    }
}
