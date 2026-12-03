import type { Vec3 } from "./Vec3"

/**
 * A rotation, as a unit quaternion. Its operations work in place, so a rotation kept in a field and
 * reused every frame allocates nothing.
 */
export class Quat {


    /** The rotation that does nothing. */
    constructor(
        public x = 0,
        public y = 0,
        public z = 0,
        public w = 1,
    ){}


    /** Give the quaternion new components. */
    public set(x: number, y: number, z: number, w: number): this {
        this.x = x
        this.y = y
        this.z = z
        this.w = w
        return this
    }

    /** Become the rotation that does nothing. */
    public identity(): this {
        return this.set(0, 0, 0, 1)
    }

    /**
     * Become the rotation of an angle around an axis.
     *
     * @param x - The axis, not necessarily of unit length.
     * @param angle - The angle, in radians.
     */
    public setAxisAngle(x: number, y: number, z: number, angle: number): this {
        const length = Math.hypot(x, y, z)
        if(length === 0) throw new Error("A rotation axis cannot be the zero vector.")
        const s = Math.sin(angle / 2) / length
        return this.set(x * s, y * s, z * s, Math.cos(angle / 2))
    }

    /** Take the components of another quaternion. */
    public copyFrom(other: Quat): this {
        return this.set(other.x, other.y, other.z, other.w)
    }

    /** Become the rotation applying another one first, then this one: `this = this × other`. */
    public multiply(other: Quat): this {
        const { x, y, z, w } = this
        return this.set(
            w * other.x + x * other.w + y * other.z - z * other.y,
            w * other.y - x * other.z + y * other.w + z * other.x,
            w * other.z + x * other.y - y * other.x + z * other.w,
            w * other.w - x * other.x - y * other.y - z * other.z,
        )
    }

    /**
     * Become the rotation of a camera or a character in the world of the engine, where `z` is the height:
     * turn around z by `yaw`, then tip around the turned x axis by `pitch`, then roll around the resulting
     * y axis.
     *
     * @param yaw - The turn around the vertical axis, in radians.
     * @param pitch - The tip around the side axis, in radians.
     * @param roll - The roll around the third axis, in radians.
     */
    public setEulerZXY(yaw: number, pitch: number, roll = 0): this {
        this.setAxisAngle(0, 0, 1, yaw)
        this.multiply(AXIS.setAxisAngle(1, 0, 0, pitch))
        return this.multiply(AXIS.setAxisAngle(0, 1, 0, roll))
    }

    /**
     * Become a rotation between two others, along the shortest arc.
     *
     * @param from - The rotation at `t = 0`.
     * @param to - The rotation at `t = 1`.
     * @param t - How far along, from 0 to 1.
     */
    public setSlerp(from: Quat, to: Quat, t: number): this {
        let dot = from.x * to.x + from.y * to.y + from.z * to.z + from.w * to.w
        const sign = dot < 0 ? -1 : 1
        dot *= sign
        let a: number
        let b: number
        if(dot > 0.9995){
            a = 1 - t
            b = t * sign
        } else {
            const angle = Math.acos(dot)
            const sine = Math.sin(angle)
            a = Math.sin((1 - t) * angle) / sine
            b = Math.sin(t * angle) / sine * sign
        }
        return this.set(
            from.x * a + to.x * b,
            from.y * a + to.y * b,
            from.z * a + to.z * b,
            from.w * a + to.w * b,
        ).normalize()
    }

    /**
     * Turn a vector by the rotation.
     *
     * @param out - Where the result goes. It may be the vector itself.
     */
    public rotateVec(vector: Vec3, out: Vec3): Vec3 {
        const { x, y, z, w } = this
        const tx = 2 * (y * vector.z - z * vector.y)
        const ty = 2 * (z * vector.x - x * vector.z)
        const tz = 2 * (x * vector.y - y * vector.x)
        return out.set(
            vector.x + w * tx + y * tz - z * ty,
            vector.y + w * ty + z * tx - x * tz,
            vector.z + w * tz + x * ty - y * tx,
        )
    }

    /** Bring the quaternion back to unit length, after many multiplications drifted it. */
    public normalize(): this {
        const length = Math.hypot(this.x, this.y, this.z, this.w)
        if(length === 0) throw new Error("The zero quaternion is not a rotation.")
        return this.set(this.x / length, this.y / length, this.z / length, this.w / length)
    }

    /** A new quaternion with the same components. */
    public clone(): Quat {
        return new Quat(this.x, this.y, this.z, this.w)
    }

    /** Does the other quaternion have exactly the same components? */
    public equals(other: Quat): boolean {
        return this.x === other.x && this.y === other.y && this.z === other.z && this.w === other.w
    }
}

/** The rotation being composed, so `setEulerZXY` allocates nothing. */
const AXIS = new Quat()
