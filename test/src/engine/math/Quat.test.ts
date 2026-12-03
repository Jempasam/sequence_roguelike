import { describe, expect, test } from "vitest"
import { Quat } from "@game/core-src/engine/math/Quat"
import { Vec3 } from "@game/core-src/engine/math/Vec3"

function close(actual: Vec3, x: number, y: number, z: number): void {
    expect(actual.x).toBeCloseTo(x, 5)
    expect(actual.y).toBeCloseTo(y, 5)
    expect(actual.z).toBeCloseTo(z, 5)
}

describe("Quat.rotateVec", () => {
    test("a quarter turn around y → z goes to x", () => {
        const q = new Quat().setAxisAngle(0, 1, 0, Math.PI / 2)
        close(q.rotateVec(new Vec3(0, 0, 1), new Vec3()), 1, 0, 0)
    })

    test("into the vector itself → same as into another vector", () => {
        const q = new Quat().setAxisAngle(1, 1, 0, 0.8)
        const expected = q.rotateVec(new Vec3(1, 2, 3), new Vec3())
        const v = new Vec3(1, 2, 3)
        q.rotateVec(v, v)
        close(v, expected.x, expected.y, expected.z)
    })
})

describe("Quat.setEulerZXY", () => {
    test("yaw only → same as a rotation around z, the height", () => {
        const turned = new Quat().setEulerZXY(0.9, 0).rotateVec(new Vec3(1, 2, 3), new Vec3())
        const expected = new Quat().setAxisAngle(0, 0, 1, 0.9).rotateVec(new Vec3(1, 2, 3), new Vec3())
        close(turned, expected.x, expected.y, expected.z)
    })

    test("yaw then pitch → pitch tips around the turned side axis", () => {
        // The pitch is applied first and sends y to z, which the yaw around z then leaves where it is.
        const q = new Quat().setEulerZXY(Math.PI / 2, Math.PI / 2)
        close(q.rotateVec(new Vec3(0, 1, 0), new Vec3()), 0, 0, 1)
    })

    test("roll only → same as a rotation around y", () => {
        const rolled = new Quat().setEulerZXY(0, 0, 0.6).rotateVec(new Vec3(1, 2, 3), new Vec3())
        const expected = new Quat().setAxisAngle(0, 1, 0, 0.6).rotateVec(new Vec3(1, 2, 3), new Vec3())
        close(rolled, expected.x, expected.y, expected.z)
    })
})

describe("Quat.setSlerp", () => {
    test("t at 0 and 1 → the two ends", () => {
        const a = new Quat().setAxisAngle(0, 1, 0, 0.2)
        const b = new Quat().setAxisAngle(0, 1, 0, 1.4)
        expect(new Quat().setSlerp(a, b, 0).w).toBeCloseTo(a.w, 6)
        expect(new Quat().setSlerp(a, b, 1).w).toBeCloseTo(b.w, 6)
    })

    test("halfway between two turns around y → the mean angle", () => {
        const a = new Quat().setAxisAngle(0, 1, 0, 0)
        const b = new Quat().setAxisAngle(0, 1, 0, Math.PI / 2)
        const mid = new Quat().setSlerp(a, b, 0.5)
        close(mid.rotateVec(new Vec3(0, 0, 1), new Vec3()), Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4))
    })

    test("opposite signs of the same rotation → no long way round", () => {
        const a = new Quat().setAxisAngle(0, 1, 0, 0.2)
        const b = new Quat().setAxisAngle(0, 1, 0, 0.4)
        b.set(-b.x, -b.y, -b.z, -b.w)
        const mid = new Quat().setSlerp(a, b, 0.5)
        close(mid.rotateVec(new Vec3(0, 0, 1), new Vec3()), Math.sin(0.3), 0, Math.cos(0.3))
    })
})
