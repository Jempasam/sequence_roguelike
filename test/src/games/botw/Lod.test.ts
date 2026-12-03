import { describe, expect, test } from "vitest"
import { MeshBuilder } from "@game/core-src/engine/gpu/MeshBuilder"
import { selectLod } from "@game/core-src/games/botw/sim/lod/LodPolicy"
import type { LodConfig } from "@game/core-src/games/botw/sim/lod/LodPolicy"
import { WorldGenerator } from "@game/core-src/games/botw/sim/world/WorldGenerator"
import { addTerrainMesh } from "@game/core-src/games/botw/ui/render/TerrainMesh"

// --- Fixture builders ---

const CONFIG: LodConfig = { distances: [100, 200], hysteresis: 10 }

// --- Tests ---

describe("selectLod", () => {
    test("something with no level yet → the plain level of its distance", () => {
        expect(selectLod(50, null, CONFIG)).toBe(0)
        expect(selectLod(150, null, CONFIG)).toBe(1)
        expect(selectLod(500, null, CONFIG)).toBe(2)
    })

    test("a distance on a limit → belongs to the finer level", () => {
        expect(selectLod(100, null, CONFIG)).toBe(0)
    })

    test("just past a limit → keeps its level until the margin is crossed", () => {
        expect(selectLod(105, 0, CONFIG)).toBe(0)
        expect(selectLod(111, 0, CONFIG)).toBe(1)
    })

    test("just back before a limit → keeps its level until the margin is crossed", () => {
        expect(selectLod(95, 1, CONFIG)).toBe(1)
        expect(selectLod(89, 1, CONFIG)).toBe(0)
    })

    test("a distance wobbling around a limit → never changes the level twice", () => {
        let level = selectLod(90, null, CONFIG)
        let changes = 0
        for(let i = 0; i < 200; i++){
            const next = selectLod(100 + 8 * Math.sin(i), level, CONFIG)
            if(next !== level) changes++
            level = next
        }
        expect(changes).toBe(0)
    })

    test("a leap over several levels → lands on the right one", () => {
        expect(selectLod(1000, 0, CONFIG)).toBe(2)
        expect(selectLod(0, 2, CONFIG)).toBe(0)
    })

    test("no limits → a single level", () => {
        expect(selectLod(1e9, null, { distances: [], hysteresis: 5 })).toBe(0)
    })

    test("a level out of range → taken as having none", () => {
        expect(selectLod(50, 7, CONFIG)).toBe(0)
    })
})

describe("addTerrainMesh skirts", () => {
    const chunk = new WorldGenerator(1207).chunk(0, 0)

    test("with skirts → four walls of extra vertices and triangles", () => {
        const plain = new MeshBuilder()
        const skirted = new MeshBuilder()
        addTerrainMesh(plain, chunk, 4)
        addTerrainMesh(skirted, chunk, 4, true)
        const size = 17
        expect(skirted.vertexCount - plain.vertexCount).toBe(4 * size)
        expect(skirted.triangleCount - plain.triangleCount).toBe(4 * 16 * 2)
    })

    test("the skirt → hangs below the edge it comes from, never above", () => {
        const builder = new MeshBuilder()
        addTerrainMesh(builder, chunk, 8, true)
        const { vertices } = builder.parts[0]
        const size = 9
        for(let e = 0; e < 4; e++){
            for(let k = 0; k < size; k++){
                const skirt = size * size + e * size + k
                const z = vertices[skirt * 9 + 2]
                // The same edge vertex, its place in the grid.
                const x = vertices[skirt * 9]
                const y = vertices[skirt * 9 + 1]
                expect(z).toBeLessThan(chunk.sample(x, y) - 1)
            }
        }
    })

    test("a coarser level → fewer triangles, whatever the stride", () => {
        const counts = [1, 2, 4, 8].map(stride => {
            const builder = new MeshBuilder()
            addTerrainMesh(builder, chunk, stride, true)
            return builder.triangleCount
        })
        expect(counts).toEqual([...counts].sort((a, b) => b - a))
        expect(new Set(counts).size).toBe(4)
    })
})
