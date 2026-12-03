import { describe, expect, test } from "vitest"
import {
    BILLBOARD_ALL_BUT_AXIS, BILLBOARD_AXIS, BILLBOARD_SPHERICAL, billboardAxes,
} from "@game/core-src/engine/gpu/Billboard"

// --- Fixture builders ---

function dot(a: readonly number[], b: readonly number[]): number {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function unit(x: number, y: number, z: number): [number, number, number] {
    const length = Math.hypot(x, y, z)
    return [x / length, y / length, z / length]
}

// --- Tests ---

describe("billboardAxes", () => {
    test("spherical, eye above at a slant → the card faces the eye on every axis", () => {
        const toEye = unit(3, 1, 4)
        const { right, up } = billboardAxes(BILLBOARD_SPHERICAL, toEye, 0, 0)
        expect(dot(right, toEye)).toBeCloseTo(0, 6)
        expect(dot(up, toEye)).toBeCloseTo(0, 6)
        expect(up[2]).toBeGreaterThan(0)
    })

    test("one axis without tilt, eye above → stays upright, its width across the view", () => {
        const toEye = unit(0, -5, 8)
        const { right, up } = billboardAxes(BILLBOARD_AXIS, toEye, 0, 0)
        expect(up.map(Math.abs)).toEqual([0, 0, 1])
        expect(right[2]).toBeCloseTo(0, 6)
        expect(dot(right, toEye)).toBeCloseTo(0, 6)
    })

    test("one axis with a tilt, eye above → leans toward the eye by a share, never facing it", () => {
        const toEye = unit(0, -5, 8)
        const upright = billboardAxes(BILLBOARD_AXIS, toEye, 0, 0).up
        const leaning = billboardAxes(BILLBOARD_AXIS, toEye, 0, 0.25).up
        const facing = billboardAxes(BILLBOARD_SPHERICAL, toEye, 0, 0).up
        // The top moves away from the eye as the card turns its face up toward it.
        expect(leaning[1]).toBeGreaterThan(upright[1])
        expect(leaning[1]).toBeLessThan(facing[1])
    })

    test("one axis with a tilt, eye level → upright, whatever the tilt", () => {
        const { up } = billboardAxes(BILLBOARD_AXIS, [4, 2, 0], 0, 1)
        expect(up[0]).toBeCloseTo(0, 6)
        expect(up[1]).toBeCloseTo(0, 6)
        expect(up[2]).toBeCloseTo(1, 6)
    })

    test("all but the axis → keeps the heading of its width wherever the eye goes", () => {
        for(const toEye of [unit(1, 0, 0.2), unit(-2, 3, 1), unit(0, 1, 5)]){
            const { right, up } = billboardAxes(BILLBOARD_ALL_BUT_AXIS, toEye, Math.PI / 2, 0)
            expect(right[0]).toBeCloseTo(0, 6)
            expect(right[1]).toBeCloseTo(1, 6)
            expect(dot(up, right)).toBeCloseTo(0, 6)
            expect(up[2]).toBeGreaterThan(0)
        }
    })

    test("eye straight above, spherical → still two unit directions", () => {
        const { right, up } = billboardAxes(BILLBOARD_SPHERICAL, [0, 0, 10], 0, 0)
        expect(Math.hypot(...right)).toBeCloseTo(1, 6)
        expect(Math.hypot(...up)).toBeCloseTo(1, 6)
    })
})
