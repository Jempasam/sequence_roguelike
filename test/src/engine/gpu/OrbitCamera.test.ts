import { describe, expect, test } from "vitest"
import { Frustum } from "@game/core-src/engine/math/Frustum"
import { Mat4 } from "@game/core-src/engine/math/Mat4"
import { Vec3 } from "@game/core-src/engine/math/Vec3"
import { OrbitCamera } from "@game/core-src/engine/gpu/OrbitCamera"

// --- Fixture builders ---

function orbit(yaw: number, elevation: number): OrbitCamera {
    const view = new OrbitCamera()
    view.target.set(10, 20, 3)
    view.yaw = yaw
    view.elevation = elevation
    view.distance = 10
    view.update(16 / 9)
    return view
}

function projected(view: OrbitCamera, point: Vec3): Vec3 {
    return view.camera.viewProjectionInto(new Mat4()).projectPoint(point, new Vec3())
}

// --- Tests ---

describe("OrbitCamera eye", () => {
    test("straight above → the eye is over the target at the distance", () => {
        const eye = orbit(0, Math.PI / 2).eyeInto(new Vec3())
        expect(eye.x).toBeCloseTo(10, 5)
        expect(eye.y).toBeCloseTo(20, 5)
        expect(eye.z).toBeCloseTo(13, 5)
    })

    test("at the level of the target, heading north → the eye is south of it, at the distance", () => {
        const eye = orbit(0, 0).eyeInto(new Vec3())
        expect(eye.x).toBeCloseTo(10, 5)
        expect(eye.y).toBeCloseTo(30, 5)
        expect(eye.z).toBeCloseTo(3, 5)
    })

    test("heading east at the level of the target → the eye is west of it", () => {
        const eye = orbit(Math.PI / 2, 0).eyeInto(new Vec3())
        expect(eye.x).toBeCloseTo(0, 5)
        expect(eye.y).toBeCloseTo(20, 5)
    })

    test("any angles → the eye stays at the distance from the target", () => {
        for(const [yaw, elevation] of [[0.3, 0.2], [2, 0.9], [-1.5, 1.2], [4, 0.05]]){
            const view = orbit(yaw, elevation)
            expect(view.eyeInto(new Vec3()).distanceTo(view.target)).toBeCloseTo(10, 5)
        }
    })
})

describe("OrbitCamera view", () => {
    test("any angles → the target is at the center of the screen", () => {
        for(const [yaw, elevation] of [[0, 0.5], [1, 1.2], [-2, 0.1]]){
            const center = projected(orbit(yaw, elevation), new Vec3(10, 20, 3))
            expect(center.x).toBeCloseTo(0, 5)
            expect(center.y).toBeCloseTo(0, 5)
        }
    })

    test("heading north, seen from above → what lies north is higher on the screen", () => {
        const view = orbit(0, Math.PI / 2)
        const north = projected(view, new Vec3(10, 15, 3))
        expect(north.y).toBeGreaterThan(0)
    })

    test("heading east, seen from above → what lies east is higher on the screen", () => {
        const view = orbit(Math.PI / 2, Math.PI / 2)
        expect(projected(view, new Vec3(15, 20, 3)).y).toBeGreaterThan(0)
    })

    test("at the level of the target → what is higher in the world is higher on the screen", () => {
        const view = orbit(0, 0)
        expect(projected(view, new Vec3(10, 20, 5)).y).toBeGreaterThan(0)
    })

    test("heading north at level → what lies east of the target is on the right of the screen", () => {
        const view = orbit(0, 0.4)
        expect(projected(view, new Vec3(14, 20, 3)).x).toBeGreaterThan(0)
    })

    test("something ahead → inside the frustum, something behind the eye → outside", () => {
        const view = orbit(0, 0.4)
        const frustum = new Frustum().setFromMatrix(view.camera.viewProjectionInto(new Mat4()))
        expect(frustum.intersectsSphere(10, 20, 3, 0.5)).toBe(true)
        const eye = view.eyeInto(new Vec3())
        const away = new Vec3().setDifference(eye, view.target).normalize().scale(30).add(eye)
        expect(frustum.intersectsSphere(away.x, away.y, away.z, 0.5)).toBe(false)
    })

    test("the near plane → its depth is -1, at `near` in front of the eye", () => {
        const view = orbit(0, Math.PI / 2)
        const eye = view.eyeInto(new Vec3())
        const nearPoint = new Vec3(eye.x, eye.y, eye.z - view.near)
        expect(projected(view, nearPoint).z).toBeCloseTo(-1, 4)
    })
})

describe("OrbitCamera.headingInto", () => {
    test("yaw 0 → toward -y, a quarter turn → toward +x", () => {
        const view = new OrbitCamera()
        const north = view.headingInto(new Vec3())
        expect(north.x).toBeCloseTo(0, 6)
        expect(north.y).toBeCloseTo(-1, 6)
        expect(north.z).toBe(0)
        view.yaw = Math.PI / 2
        const east = view.headingInto(new Vec3())
        expect(east.x).toBeCloseTo(1, 6)
        expect(east.y).toBeCloseTo(0, 6)
    })
})

describe("OrbitCamera.update", () => {
    test("a near plane beyond the target → the camera sees only past it", () => {
        const view = new OrbitCamera()
        view.near = 200
        view.far = 5000
        const camera = view.update(1)
        expect(camera.depthNear).toBeCloseTo(view.distance - 200, 9)
        expect(camera.depthFar).toBeCloseTo(5000 - view.distance, 9)
    })

    test("a far plane before the near one → throws", () => {
        const view = new OrbitCamera()
        view.far = 0.2
        expect(() => view.update(1)).toThrow()
    })

    test("a wider screen → a wider focal plane at the same height", () => {
        const view = new OrbitCamera()
        const square = view.update(1).viewSize.width
        const wide = view.update(2).viewSize.width
        expect(wide).toBeCloseTo(2 * square, 6)
        expect(view.camera.viewSize.height).toBeCloseTo(square, 6)
    })
})
