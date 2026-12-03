import { describe, expect, test } from "vitest"
import { cutoutMipmaps, normalMipmaps } from "@game/core-src/engine/image/mipmaps"
import type { PixelData } from "@game/core-src/engine/image/PixelData"

// --- Fixture builders ---

/** A square of a side, every texel opaque where `covered` says so, transparent elsewhere. */
function image(side: number, covered: (x: number, y: number) => boolean): PixelData {
    const data = new Uint8Array(side * side * 4)
    for(let y = 0; y < side; y++){
        for(let x = 0; x < side; x++){
            const at = (y * side + x) * 4
            data.set(covered(x, y) ? [200, 100, 50, 255] : [0, 0, 0, 0], at)
        }
    }
    return { width: side, height: side, data }
}

function coverage(pixels: PixelData): number {
    let over = 0
    for(let i = 3; i < pixels.data.length; i += 4) if(pixels.data[i] >= 128) over++
    return over / (pixels.width * pixels.height)
}

// --- Tests ---

describe("cutoutMipmaps", () => {
    test("a square of 16 → five levels, halving down to one texel", () => {
        const levels = cutoutMipmaps(image(16, () => true), 0.5)
        expect(levels.map(level => level.width)).toEqual([16, 8, 4, 2, 1])
    })

    test("thin lines → never thinner than at the start, where plain averages lose them", () => {
        const lines = image(64, x => x % 8 === 0)
        const levels = cutoutMipmaps(lines, 0.5)
        for(const level of levels) expect(coverage(level)).toBeGreaterThanOrEqual(0.125)
    })

    test("an alpha in a gradient → the coverage of the image at each level", () => {
        const side = 64
        const data = new Uint8Array(side * side * 4)
        for(let y = 0; y < side; y++){
            for(let x = 0; x < side; x++){
                data[(y * side + x) * 4 + 3] = Math.round(255 * Math.sin(x * 0.7 + y * 0.3) ** 2)
            }
        }
        const gradient = { width: side, height: side, data }
        const levels = cutoutMipmaps(gradient, 0.5)
        for(const level of levels.slice(1, 4)) expect(coverage(level)).toBeCloseTo(coverage(gradient), 1)
    })

    test("an atlas of four pictures → each keeps its own coverage", () => {
        const atlas = image(64, (x, y) => (x < 32 && y < 32) ? x % 4 === 0 : (x >= 32 && y >= 32))
        const [, level] = cutoutMipmaps(atlas, 0.5, 2)
        const quarter = (left: number, top: number): number => {
            let over = 0
            for(let y = top; y < top + 16; y++){
                for(let x = left; x < left + 16; x++) if(level.data[(y * 32 + x) * 4 + 3] >= 128) over++
            }
            return over / 256
        }
        expect(quarter(0, 0)).toBeGreaterThanOrEqual(0.25)
        expect(quarter(0, 0)).toBeLessThan(1)
        expect(quarter(16, 16)).toBe(1)
        expect(quarter(16, 0)).toBe(0)
    })

    test("not a square → throws", () => {
        expect(() => cutoutMipmaps({ width: 4, height: 2, data: new Uint8Array(32) }, 0.5)).toThrow()
    })
})

describe("normalMipmaps", () => {
    test("normals turned apart → averaged to unit length again, and opaque", () => {
        const side = 2
        const data = new Uint8Array(side * side * 4)
        const tilted = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]]
        tilted.forEach(([x, y, z], i) => {
            const length = Math.hypot(x, y, z)
            data.set([x / length, y / length, z / length].map(c => Math.round((c + 1) * 127.5)), i * 4)
            data[i * 4 + 3] = 255
        })
        const [, top] = normalMipmaps({ width: side, height: side, data })
        const n = [0, 1, 2].map(i => top.data[i] / 127.5 - 1)
        expect(Math.hypot(...n)).toBeCloseTo(1, 1)
        expect(n[2]).toBeCloseTo(1, 1)
        expect(top.data[3]).toBe(255)
    })
})
