import { describe, expect, test } from "vitest"
import { Camera } from "@game/core-src/engine/gpu/Camera"
import { Mat4 } from "@game/core-src/engine/math/Mat4"
import { Vec3 } from "@game/core-src/engine/math/Vec3"

// --- Fixture builders ---

function close(actual: Vec3, x: number, y: number, z: number): void {
    expect(actual.x).toBeCloseTo(x, 5)
    expect(actual.y).toBeCloseTo(y, 5)
    expect(actual.z).toBeCloseTo(z, 5)
}

function expectIdentity(m: Mat4, digits: number): void {
    for(let i = 0; i < 16; i++) expect(m.elements[i]).toBeCloseTo(i % 5 === 0 ? 1 : 0, digits)
}

/** A perspective camera on the origin of the focal plane, 20 wide and high, seeing the eye at 10. */
function perspectiveCamera(): Camera {
    const camera = new Camera(20, 20)
    camera.fov = Math.PI / 2
    camera.depthNear = 9
    camera.depthFar = 100
    return camera
}

// --- Tests ---

describe("Mat4.rotateX and rotateY", () => {
    test("rotateX a quarter turn → y goes to z", () => {
        close(new Mat4().rotateX(Math.PI / 2).transformPoint(new Vec3(0, 1, 0), new Vec3()), 0, 0, 1)
    })

    test("rotateY a quarter turn → z goes to x", () => {
        close(new Mat4().rotateY(Math.PI / 2).transformPoint(new Vec3(0, 0, 1), new Vec3()), 1, 0, 0)
    })

    test("translate then rotateY → turns around the moved origin", () => {
        const m = new Mat4().translate(5, 0, 0).rotateY(Math.PI / 2)
        close(m.transformPoint(new Vec3(0, 0, 1), new Vec3()), 6, 0, 0)
    })
})

describe("Mat4.projectPoint", () => {
    test("a w of 2 → coordinates divided by 2", () => {
        const m = new Mat4()
        m.elements[15] = 2
        close(m.projectPoint(new Vec3(2, 4, 6), new Vec3()), 1, 2, 3)
    })

    test("a camera projection → the focal point is the center, the near plane has depth -1, the far 1", () => {
        const projection = perspectiveCamera().viewProjectionInto(new Mat4())
        const focal = projection.projectPoint(new Vec3(0, 0, 0), new Vec3())
        expect(focal.x).toBeCloseTo(0, 6)
        expect(focal.y).toBeCloseTo(0, 6)
        close(projection.projectPoint(new Vec3(0, 0, 9), new Vec3()), 0, 0, -1)
        close(projection.projectPoint(new Vec3(0, 0, -100), new Vec3()), 0, 0, 1)
    })

    test("a camera projection → the world's y goes down on the screen", () => {
        const projection = perspectiveCamera().viewProjectionInto(new Mat4())
        expect(projection.projectPoint(new Vec3(0, 5, 0), new Vec3()).y).toBeLessThan(0)
    })
})

describe("Mat4.setInverse", () => {
    test("a composed transform → times its inverse gives the identity", () => {
        const m = new Mat4().translate(1, 2, 3).rotateX(0.4).rotateY(-0.7).scale(2, 3, 4)
        expectIdentity(new Mat4().setProduct(m, new Mat4().setInverse(m)), 4)
    })

    test("the projection of a camera → times its inverse gives the identity", () => {
        const m = perspectiveCamera().viewProjectionInto(new Mat4())
        expectIdentity(new Mat4().setProduct(m, new Mat4().setInverse(m)), 3)
    })

    test("into itself → same as into another matrix", () => {
        const m = new Mat4().translate(4, 5, 6).rotateY(1)
        const expected = new Mat4().setInverse(m)
        expect(m.setInverse(m).equals(expected)).toBe(true)
    })

    test("a flat matrix → throws", () => {
        expect(() => new Mat4().setInverse(new Mat4().scale(1, 1, 0))).toThrow()
    })
})
