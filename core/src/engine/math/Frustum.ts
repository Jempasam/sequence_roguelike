import type { Aabb } from "./Aabb"
import type { Mat4 } from "./Mat4"

/** How a shape stands against a frustum. */
export type Containment = "outside" | "intersecting" | "inside"

/**
 * The volume a camera sees, as six planes whose normals point inward. Its operations work in place, so a
 * frustum kept in a field and reused every frame allocates nothing.
 *
 * @remarks
 * The planes come from a view-projection matrix (Gribb-Hartmann), in the order left, right, bottom, top,
 * near, far. Four values stand for each: the normal `a, b, c` and the offset `d`, so that a point is on the
 * visible side when `a·x + b·y + c·z + d >= 0`.
 */
export class Frustum {


    /** The six planes, four values each, with unit normals. */
    public readonly planes = new Float32Array(24)


    /** Take the planes of what a view-projection matrix sees, for depth between -1 and 1. */
    public setFromMatrix(viewProjection: Mat4): this {
        const e = viewProjection.elements
        for(let plane = 0; plane < 6; plane++){
            const row = plane >> 1
            const sign = plane & 1 ? -1 : 1
            const base = plane * 4
            const a = e[3] + sign * e[row]
            const b = e[7] + sign * e[4 + row]
            const c = e[11] + sign * e[8 + row]
            const d = e[15] + sign * e[12 + row]
            const length = Math.hypot(a, b, c)
            if(length === 0) throw new Error("A degenerate matrix has no frustum.")
            this.planes[base] = a / length
            this.planes[base + 1] = b / length
            this.planes[base + 2] = c / length
            this.planes[base + 3] = d / length
        }
        return this
    }

    /** Is the sphere at least partly visible? */
    public intersectsSphere(x: number, y: number, z: number, radius: number): boolean {
        for(let plane = 0; plane < 6; plane++){
            const base = plane * 4
            const p = this.planes
            if(p[base] * x + p[base + 1] * y + p[base + 2] * z + p[base + 3] < -radius) return false
        }
        return true
    }

    /** Is the box outside, crossing the border of the view, or fully inside? */
    public classifyAabb(box: Aabb): Containment {
        let result: Containment = "inside"
        const p = this.planes
        for(let plane = 0; plane < 6; plane++){
            const base = plane * 4
            const nx = p[base]
            const ny = p[base + 1]
            const nz = p[base + 2]
            const d = p[base + 3]
            const farthest = nx * (nx >= 0 ? box.max.x : box.min.x)
                + ny * (ny >= 0 ? box.max.y : box.min.y)
                + nz * (nz >= 0 ? box.max.z : box.min.z) + d
            if(farthest < 0) return "outside"
            const nearest = nx * (nx >= 0 ? box.min.x : box.max.x)
                + ny * (ny >= 0 ? box.min.y : box.max.y)
                + nz * (nz >= 0 ? box.min.z : box.max.z) + d
            if(nearest < 0) result = "intersecting"
        }
        return result
    }

    /** Is the box at least partly visible? */
    public intersectsAabb(box: Aabb): boolean {
        return this.classifyAabb(box) !== "outside"
    }
}
