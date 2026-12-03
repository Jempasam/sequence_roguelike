/**
 * A point or a direction in three dimensions. Its operations work in place, so a vector kept in a field
 * and reused every frame allocates nothing.
 */
export class Vec3 {


    constructor(
        public x = 0,
        public y = 0,
        public z = 0,
    ){}


    /** Give the vector new coordinates. */
    public set(x: number, y: number, z: number): this {
        this.x = x
        this.y = y
        this.z = z
        return this
    }

    /** Take the coordinates of another vector. */
    public copyFrom(other: Vec3): this {
        return this.set(other.x, other.y, other.z)
    }

    /** A new vector with the same coordinates. */
    public clone(): Vec3 {
        return new Vec3(this.x, this.y, this.z)
    }

    /** Does the other vector have exactly the same coordinates? */
    public equals(other: Vec3): boolean {
        return this.x === other.x && this.y === other.y && this.z === other.z
    }


    //// Arithmetic ////

    /** Add another vector. */
    public add(other: Vec3): this {
        return this.set(this.x + other.x, this.y + other.y, this.z + other.z)
    }

    /** Subtract another vector. */
    public sub(other: Vec3): this {
        return this.set(this.x - other.x, this.y - other.y, this.z - other.z)
    }

    /** Become `a - b`. Either may be this vector. */
    public setDifference(a: Vec3, b: Vec3): this {
        return this.set(a.x - b.x, a.y - b.y, a.z - b.z)
    }

    /** Multiply each coordinate by a factor. */
    public scale(factor: number): this {
        return this.set(this.x * factor, this.y * factor, this.z * factor)
    }

    /** Add another vector multiplied by a factor, as `this += other × factor`. */
    public addScaled(other: Vec3, factor: number): this {
        return this.set(this.x + other.x * factor, this.y + other.y * factor, this.z + other.z * factor)
    }

    /** Move toward another vector: `0` stays, `1` reaches it. */
    public lerp(other: Vec3, t: number): this {
        return this.set(
            this.x + (other.x - this.x) * t,
            this.y + (other.y - this.y) * t,
            this.z + (other.z - this.z) * t,
        )
    }


    //// Products and lengths ////

    /** The dot product with another vector. */
    public dot(other: Vec3): number {
        return this.x * other.x + this.y * other.y + this.z * other.z
    }

    /** Become the cross product `a × b`. Either may be this vector. */
    public setCross(a: Vec3, b: Vec3): this {
        return this.set(
            a.y * b.z - a.z * b.y,
            a.z * b.x - a.x * b.z,
            a.x * b.y - a.y * b.x,
        )
    }

    /** The squared length, which avoids the root when only comparing. */
    public get magnitudeSquared(): number {
        return this.x * this.x + this.y * this.y + this.z * this.z
    }

    /**
     * The length.
     *
     * @remarks
     * Not named `length`: a vector must not look like a list of numbers, which is how uniform values tell
     * them apart.
     */
    public get magnitude(): number {
        return Math.sqrt(this.magnitudeSquared)
    }

    /** The distance to another point. */
    public distanceTo(other: Vec3): number {
        return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z)
    }

    /** Bring the vector to unit length. The zero vector has no direction and stays zero. */
    public normalize(): this {
        const magnitude = this.magnitude
        return magnitude === 0 ? this : this.scale(1 / magnitude)
    }
}
