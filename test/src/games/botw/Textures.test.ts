import { describe, expect, test } from "vitest"
import { ATLAS_CELL, ATLAS_PAD, ATLAS_SIZE, paintAtlas } from "@game/core-src/games/botw/ui/textures/MaterialAtlas"
import { MATERIALS, surfaceOf } from "@game/core-src/games/botw/ui/textures/patterns"
import { Canvas, tileFbm, tileNoise } from "@game/core-src/games/botw/ui/textures/TextureSynth"

// --- Tests ---

describe("TextureSynth", () => {
    test("tiling noise → the same on both edges of the tile", () => {
        for(let i = 0; i < 20; i++){
            const v = i / 20
            expect(tileNoise(3, 0, v, 7)).toBeCloseTo(tileNoise(3, 1, v, 7), 9)
            expect(tileFbm(3, v, 0, 5, 4, 0.5, 3)).toBeCloseTo(tileFbm(3, v, 1, 5, 4, 0.5, 3), 9)
        }
    })

    test("a painted canvas → every value kept within 0 to 1", () => {
        const canvas = new Canvas(8).paint((u, v, out) => {
            out.r = 2
            out.g = -1
            out.height = u + v
        })
        expect(Math.max(...canvas.r)).toBe(1)
        expect(Math.min(...canvas.g)).toBe(0)
        expect(Math.max(...canvas.height)).toBeLessThanOrEqual(1)
    })
})

describe("Material atlas", () => {
    test("every material → a tile of the atlas, found by its name", () => {
        expect(MATERIALS.length).toBeLessThanOrEqual(16)
        expect(surfaceOf("bark")).toBe(MATERIALS.findIndex(material => material.id === "bark"))
        expect(() => surfaceOf("gold")).toThrow()
    })

    test("a tile → its padding copied from its other side, so it wraps without a seam", () => {
        const { albedo } = paintAtlas(1, [surfaceOf("ashlar")])
        const tile = surfaceOf("ashlar")
        const left = (tile % 4) * ATLAS_CELL
        const top = Math.floor(tile / 4) * ATLAS_CELL
        const at = (x: number, y: number): number => albedo.data[((top + y) * ATLAS_SIZE + left + x) * 4]
        const content = ATLAS_CELL - 2 * ATLAS_PAD
        for(let y = ATLAS_PAD; y < ATLAS_CELL - ATLAS_PAD; y += 17){
            expect(at(ATLAS_PAD - 1, y)).toBe(at(ATLAS_PAD - 1 + content, y))
        }
    })

    test("the same seed → the same pictures; the materials → varied, not flat", () => {
        const a = paintAtlas(1, [0, 5, 13])
        const b = paintAtlas(1, [0, 5, 13])
        expect(Buffer.compare(a.albedo.data, b.albedo.data)).toBe(0)
        const shades = new Set<number>()
        for(let i = 0; i < 4000; i++) shades.add(a.albedo.data[i * 4 * 37])
        expect(shades.size).toBeGreaterThan(20)
    })

    test("foliage → cut out, with holes and leaves; stone → opaque", () => {
        const { albedo } = paintAtlas(1, [surfaceOf("leaves"), surfaceOf("ashlar")])
        const alphas = (tile: number): Set<number> => {
            const found = new Set<number>()
            const left = (tile % 4) * ATLAS_CELL
            const top = Math.floor(tile / 4) * ATLAS_CELL
            for(let y = 0; y < ATLAS_CELL; y += 5){
                for(let x = 0; x < ATLAS_CELL; x += 5){
                    found.add(albedo.data[((top + y) * ATLAS_SIZE + left + x) * 4 + 3])
                }
            }
            return found
        }
        expect(alphas(surfaceOf("leaves"))).toEqual(new Set([0, 255]))
        expect(alphas(surfaceOf("ashlar"))).toEqual(new Set([255]))
    })

    test("the whole atlas → painted in a reasonable time", () => {
        const start = performance.now()
        paintAtlas(1207)
        expect(performance.now() - start).toBeLessThan(5000)
    })
})
