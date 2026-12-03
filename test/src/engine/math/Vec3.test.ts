import { describe, expect, test } from "vitest"
import { Vec3 } from "@game/core-src/engine/math/Vec3"

describe("Vec3 arithmetic", () => {
    test("add then sub the same vector → back to the start", () => {
        const v = new Vec3(1, 2, 3)
        v.add(new Vec3(4, 5, 6)).sub(new Vec3(4, 5, 6))
        expect(v.equals(new Vec3(1, 2, 3))).toBe(true)
    })

    test("addScaled → adds the other vector times the factor", () => {
        expect(new Vec3(1, 1, 1).addScaled(new Vec3(1, 2, 3), 2).equals(new Vec3(3, 5, 7))).toBe(true)
    })

    test("lerp halfway → the midpoint", () => {
        expect(new Vec3(0, 0, 0).lerp(new Vec3(2, 4, 6), 0.5).equals(new Vec3(1, 2, 3))).toBe(true)
    })

    test("setDifference into one of its operands → same as into a new vector", () => {
        const a = new Vec3(5, 5, 5)
        a.setDifference(a, new Vec3(1, 2, 3))
        expect(a.equals(new Vec3(4, 3, 2))).toBe(true)
    })
})

describe("Vec3 products and lengths", () => {
    test("x cross y → z", () => {
        const out = new Vec3().setCross(new Vec3(1, 0, 0), new Vec3(0, 1, 0))
        expect(out.equals(new Vec3(0, 0, 1))).toBe(true)
    })

    test("perpendicular vectors → zero dot", () => {
        expect(new Vec3(1, 0, 0).dot(new Vec3(0, 7, 0))).toBe(0)
    })

    test("3-4-0 → length 5 and distance 5 from the origin", () => {
        const v = new Vec3(3, 4, 0)
        expect(v.magnitude).toBe(5)
        expect(v.magnitudeSquared).toBe(25)
        expect(v.distanceTo(new Vec3())).toBe(5)
    })

    test("normalize → unit length", () => {
        expect(new Vec3(3, 4, 12).normalize().magnitude).toBeCloseTo(1, 6)
    })

    test("normalize the zero vector → stays zero, without NaN", () => {
        expect(new Vec3().normalize().equals(new Vec3())).toBe(true)
    })
})
