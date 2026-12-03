import { describe, expect, test } from "vitest"
import { MeshBuilder } from "@game/core-src/engine/gpu/MeshBuilder"
import type { Material } from "@game/core-src/engine/gpu"
import { forestSourceOf } from "@game/core-src/games/botw/sim/forest/ForestSource"
import { LEVELS } from "@game/core-src/games/botw/sim/layers"
import { spawnObjects } from "@game/core-src/games/botw/sim/objects/ObjectSpawner"
import { LazyChunkGround } from "@game/core-src/games/botw/sim/world/LazyChunkGround"
import { WorldGenerator } from "@game/core-src/games/botw/sim/world/WorldGenerator"
import { WorldGround } from "@game/core-src/games/botw/sim/world/WorldGround"
import { IMPOSTOR_COUNT } from "@game/core-src/games/botw/ui/models/impostors"
import type { ImpostorBounds } from "@game/core-src/games/botw/ui/models/impostors"
import {
    FAR_RINGS, ROOF_RING, TREE_GROUND, levelAt, roofDensity,
} from "@game/core-src/games/botw/ui/render/FarObjectRenderer"
import { forestCover, levelForStep } from "@game/core-src/games/botw/ui/render/forestCover"
import { addRoundRoof } from "@game/core-src/games/botw/ui/render/groundCover"

const generator = new WorldGenerator(1234)
const blocked = (x: number, y: number): boolean => generator.inStructure(x, y)

/** The objects of a chunk placed on the built chunk and on the ground read lazily, as plain values. */
function bothWays(cx: number, cy: number): { built: unknown[], lazy: unknown[] } {
    const plain = (objects: ReturnType<typeof spawnObjects>): unknown[] => {
        return objects.map(o => ({ ...o, kind: o.kind.id }))
    }
    const around = new WorldGround(generator)
    const lazy = new LazyChunkGround(generator, cx, cy)
    return {
        built: plain(spawnObjects(generator.seed, generator.chunk(cx, cy), around, undefined, blocked)),
        lazy: plain(spawnObjects(generator.seed, lazy, around, undefined, blocked)),
    }
}

/** The vertices of a builder: their place, by `x,y`, and their height. */
function heightsOf(builder: MeshBuilder): Map<string, number> {
    const heights = new Map<string, number>()
    for(const { vertices } of builder.parts){
        for(let i = 0; i < vertices.length; i += 9) heights.set(`${vertices[i]},${vertices[i + 1]}`, vertices[i + 2]!)
    }
    return heights
}

describe("levelAt", () => {
    test("the rings outward → trees, then roofs, then coarser roofs, never back finer", () => {
        expect(levelAt(ROOF_RING - 1)).toBe(-1)
        expect(levelAt(ROOF_RING)).toBe(0)
        const levels = Array.from({ length: FAR_RINGS + 1 }, (_, ring) => levelAt(ring))
        for(let ring = 1; ring < levels.length; ring++){
            expect(levels[ring]).toBeGreaterThanOrEqual(levels[ring - 1]!)
        }
        expect(levels[FAR_RINGS]).toBe(1)
    })
})

describe("roofDensity", () => {
    test("trees over the ground of a disk → dense in proportion, full at most", () => {
        const radius = 40
        const full = Math.PI * radius * radius / TREE_GROUND
        expect(roofDensity(0, radius)).toBe(0)
        expect(roofDensity(full / 2, radius)).toBeCloseTo(0.5)
        expect(roofDensity(full * 3, radius)).toBe(1)
    })
})

describe("addRoundRoof", () => {
    const roof = { x: 100, y: -50, radius: 30, lift: 10, density: 0.4 }

    test("a disk → a roof within it, round, its corners bare, lifted in the middle", () => {
        const builder = new MeshBuilder()
        addRoundRoof(builder, { heightAt: () => 2 }, roof, 4)
        const heights = heightsOf(builder)
        expect(heights.size).toBeGreaterThan(0)
        for(const key of heights.keys()){
            const [x, y] = key.split(",").map(Number)
            expect(Math.hypot(x! - roof.x, y! - roof.y)).toBeLessThanOrEqual(roof.radius + 4 * Math.SQRT2)
        }
        expect(heights.get("100,-52")).toBe(12)
        expect(builder.triangleCount).toBeLessThan(2 * (60 / 4) ** 2 * 0.85)
    })

    test("a roof → its density in the fourth component of the data of each vertex", () => {
        const builder = new MeshBuilder()
        addRoundRoof(builder, { heightAt: () => 0 }, roof, 8)
        for(const { data } of builder.parts){
            for(let i = 3; i < data.length; i += 4) expect(data[i]).toBeCloseTo(0.4)
        }
        expect(builder.surface).toBe(0)
    })
})

describe("forestCover", () => {
    const bounds = { halfWidth: 3, height: 10, bottom: 0 }
    const impostors = Array.from({ length: IMPOSTOR_COUNT }, () => bounds) as unknown as ImpostorBounds[]
    const material = {} as Material
    const forests = forestCover({ cover: material, impostors }, generator)
    const source = forestSourceOf(generator)

    test("a coarser ring → a level as coarse or more, twice its cells wide, below the world", () => {
        let last = 0
        for(const step of [16, 32, 64, 128, 256, 512, 4096]){
            const level = levelForStep(step)
            expect(level).toBeGreaterThanOrEqual(last)
            expect(level).toBeLessThan(LEVELS.length - 1)
            if(level < LEVELS.length - 2) expect(LEVELS[level]!.size).toBeGreaterThanOrEqual(2 * step)
            last = level
        }
    })

    test("a point → as dense as the trees its cell declares over its area", () => {
        for(const [x, y] of [[300, -900], [-5000, 2000], [12000, 7000]] as const){
            const level = levelForStep(128)
            const size = LEVELS[level]!.size
            const trees = source.treesOf(level, Math.floor(x / size), Math.floor(y / size))
            expect(forests.densityAt(x, y, 128)).toBeCloseTo(Math.min(1, trees / size / size * TREE_GROUND))
        }
    })
})

describe("LazyChunkGround", () => {
    test("many chunks, frontiers of biomes among them → the very objects of the built chunks", () => {
        let objects = 0
        const home = generator.spawnPoint()
        const ox = Math.floor(home.x / 64)
        const oy = Math.floor(home.y / 64)
        for(let cx = ox - 6; cx <= ox + 6; cx += 2){
            for(let cy = oy - 6; cy <= oy + 6; cy += 3){
                const { built, lazy } = bothWays(cx, cy)
                expect(lazy).toEqual(built)
                objects += built.length
            }
        }
        expect(objects).toBeGreaterThan(100)
    })

    test("a point → the height of the built chunk, exactly", () => {
        const built = generator.chunk(3, -2)
        const lazy = new LazyChunkGround(generator, 3, -2)
        for(const [x, y] of [[192.3, -128], [200.7, -100.2], [255.99, -65.5]]){
            expect(lazy.heightAt(x, y)).toBe(built.heightAt(x, y))
        }
    })
})
