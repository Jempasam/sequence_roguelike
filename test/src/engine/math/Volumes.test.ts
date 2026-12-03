import { describe, expect, test } from "vitest"
import { Camera } from "@game/core-src/engine/gpu/Camera"
import { Aabb } from "@game/core-src/engine/math/Aabb"
import { Frustum } from "@game/core-src/engine/math/Frustum"
import { Mat4 } from "@game/core-src/engine/math/Mat4"
import { Ray } from "@game/core-src/engine/math/Ray"
import { Vec3 } from "@game/core-src/engine/math/Vec3"

// --- Fixture builders ---

function box(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): Aabb {
    return new Aabb().set(minX, minY, minZ, maxX, maxY, maxZ)
}

/**
 * What an engine camera sees: its focal plane is the plane z = 0, 20 wide and high. Its eye is 10 above,
 * at z = 10, looking down. The near plane is at z = 9 and the far plane at z = -100, with a 90° field of
 * view, so at a depth z the view reaches ±(10 - z) in x and y.
 */
function frustum(): Frustum {
    const camera = new Camera(20, 20)
    camera.fov = Math.PI / 2
    camera.depthNear = 9
    camera.depthFar = 100
    return new Frustum().setFromMatrix(camera.viewProjectionInto(new Mat4()))
}

function ray(origin: [number, number, number], direction: [number, number, number]): Ray {
    return new Ray().set(new Vec3(...origin), new Vec3(...direction))
}

// --- Tests ---

describe("Aabb", () => {
    test("a new box → empty, and the first point makes it that point", () => {
        const b = new Aabb()
        expect(b.isEmpty).toBe(true)
        b.expandToPoint(1, 2, 3)
        expect(b.isEmpty).toBe(false)
        expect(b.equals(box(1, 2, 3, 1, 2, 3))).toBe(true)
    })

    test("union with an empty box → unchanged", () => {
        const b = box(0, 0, 0, 1, 1, 1)
        b.union(new Aabb())
        expect(b.equals(box(0, 0, 0, 1, 1, 1))).toBe(true)
    })

    test("union of two boxes → the box around both", () => {
        const b = box(0, 0, 0, 1, 1, 1).union(box(2, -1, 0, 3, 0, 5))
        expect(b.equals(box(0, -1, 0, 3, 1, 5))).toBe(true)
    })

    test("boxes only touching → intersect, boxes apart → do not", () => {
        expect(box(0, 0, 0, 1, 1, 1).intersects(box(1, 0, 0, 2, 1, 1))).toBe(true)
        expect(box(0, 0, 0, 1, 1, 1).intersects(box(1.1, 0, 0, 2, 1, 1))).toBe(false)
    })

    test("closestPoint from outside → clamped to the box", () => {
        const out = box(0, 0, 0, 1, 1, 1).closestPoint(new Vec3(5, 0.5, -3), new Vec3())
        expect(out.equals(new Vec3(1, 0.5, 0))).toBe(true)
    })
})

describe("Ray.intersectAabb", () => {
    test("straight at a box → distance to its near face", () => {
        expect(ray([0, 0, 10], [0, 0, -1]).intersectAabb(box(-1, -1, -1, 1, 1, 1))).toBeCloseTo(9, 6)
    })

    test("starting inside → 0", () => {
        expect(ray([0, 0, 0], [0, 0, -1]).intersectAabb(box(-1, -1, -1, 1, 1, 1))).toBe(0)
    })

    test("pointing away from the box → null", () => {
        expect(ray([0, 0, 10], [0, 0, 1]).intersectAabb(box(-1, -1, -1, 1, 1, 1))).toBeNull()
    })

    test("passing beside the box → null", () => {
        expect(ray([5, 0, 10], [0, 0, -1]).intersectAabb(box(-1, -1, -1, 1, 1, 1))).toBeNull()
    })

    test("parallel to a face and outside its slab → null", () => {
        expect(ray([0, 5, 10], [0, 0, -1]).intersectAabb(box(-1, -1, -1, 1, 1, 1))).toBeNull()
    })

    test("diagonal ray → hits at the right distance", () => {
        const d = Math.SQRT1_2
        const t = ray([-5, 0, 0], [d, d, 0]).intersectAabb(box(-1, -10, -1, 1, 10, 1))
        expect(t).toBeCloseTo(4 / d, 6)
    })
})

describe("Ray.intersectTriangle", () => {
    const a = new Vec3(0, 0, 0)
    const b = new Vec3(1, 0, 0)
    const c = new Vec3(0, 1, 0)

    test("straight through the triangle → its distance", () => {
        expect(ray([0.25, 0.25, 3], [0, 0, -1]).intersectTriangle(a, b, c)).toBeCloseTo(3, 6)
    })

    test("beside the triangle → null", () => {
        expect(ray([0.9, 0.9, 3], [0, 0, -1]).intersectTriangle(a, b, c)).toBeNull()
    })

    test("triangle behind the origin → null", () => {
        expect(ray([0.25, 0.25, 3], [0, 0, 1]).intersectTriangle(a, b, c)).toBeNull()
    })

    test("parallel to the triangle → null", () => {
        expect(ray([0, 0, 3], [1, 0, 0]).intersectTriangle(a, b, c)).toBeNull()
    })
})

describe("Frustum", () => {
    test("box straight ahead, below the eye → inside", () => {
        expect(frustum().classifyAabb(box(-1, -1, -11, 1, 1, -9))).toBe("inside")
    })

    test("box behind the camera, above its eye → outside", () => {
        expect(frustum().classifyAabb(box(-1, -1, 15, 1, 1, 17))).toBe("outside")
    })

    test("box between the eye and the near plane → outside", () => {
        expect(frustum().classifyAabb(box(-0.1, -0.1, 9.2, 0.1, 0.1, 9.8))).toBe("outside")
    })

    test("box beyond the far plane → outside", () => {
        expect(frustum().classifyAabb(box(-1, -1, -130, 1, 1, -120))).toBe("outside")
    })

    test("box far to the side → outside", () => {
        expect(frustum().classifyAabb(box(50, -1, -11, 52, 1, -9))).toBe("outside")
    })

    test("box crossing the right edge of the view → intersecting", () => {
        expect(frustum().classifyAabb(box(18, -1, -11, 22, 1, -9))).toBe("intersecting")
    })

    test("box large enough to hold the camera → intersecting, not outside", () => {
        expect(frustum().classifyAabb(box(-500, -500, -500, 500, 500, 500))).toBe("intersecting")
    })

    test("sphere ahead → visible, sphere far to the side → not", () => {
        expect(frustum().intersectsSphere(0, 0, -10, 1)).toBe(true)
        expect(frustum().intersectsSphere(60, 0, -10, 1)).toBe(false)
    })

    test("sphere just past the edge → visible only if its radius reaches back in", () => {
        // The right edge at z = -10 is x = 20: the center, 1 further, is 1/√2 from the plane.
        expect(frustum().intersectsSphere(21, 0, -10, 2)).toBe(true)
        expect(frustum().intersectsSphere(21, 0, -10, 0.5)).toBe(false)
    })

    test("degenerate matrix → throws", () => {
        expect(() => new Frustum().setFromMatrix(new Mat4().scale(0, 0, 0))).toThrow()
    })
})
