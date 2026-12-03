import { describe, expect, it } from "vitest"
import { LEVELS, WORLD_LEVEL } from "@game/core-src/games/botw/sim/layers"
import { forestOf, plantForest } from "@game/core-src/games/botw/sim/forest/Forest"
import { ForestSource } from "@game/core-src/games/botw/sim/forest/ForestSource"
import { WorldGenerator } from "@game/core-src/games/botw/sim/world/WorldGenerator"
import { WorldGround } from "@game/core-src/games/botw/sim/world/WorldGround"

/** Chunks spread far apart, across many biomes. */
const SPREAD: [number, number][] = []
for(let j = -6; j < 6; j++) for(let i = -6; i < 6; i++) SPREAD.push([i * 7, j * 5])

/** The trees a cell holds, summed over its 4×4 cells below. */
function childrenSum(source: ForestSource, level: number, x: number, y: number): number {
    let sum = 0
    for(let j = 0; j < 4; j++){
        for(let i = 0; i < 4; i++) sum += source.treesOf(level - 1, x * 4 + i, y * 4 + j)
    }
    return sum
}

describe("forest generation", () => {
    it("many forests → the trees declared match the trees that find room", () => {
        let planted = 0
        let declared = 0
        for(const seed of [11, 4242]){
            const generator = new WorldGenerator(seed)
            const source = new ForestSource(generator)
            const ground = new WorldGround(generator)
            for(const [cx, cy] of SPREAD){
                planted += plantForest(seed, forestOf(seed, cx, cy), ground, () => false).length
                declared += source.treesOf(1, cx, cy)
            }
        }
        expect(planted).toBeGreaterThan(0)
        expect(declared / planted).toBeGreaterThan(0.8)
        expect(declared / planted).toBeLessThan(1.25)
    })

    it("a forest declaring trees → no more are planted", () => {
        const source = new ForestSource(new WorldGenerator(11))
        for(const [cx, cy] of SPREAD.slice(0, 30)){
            expect(source.objectsOf(0, cx, cy).length).toBeLessThanOrEqual(source.treesOf(1, cx, cy))
        }
    })

    it("a cell between L2 and the world, negative too → its cells below split its trees", () => {
        const source = new ForestSource(new WorldGenerator(5))
        for(let level = 3; level < WORLD_LEVEL.index; level++){
            for(const [x, y] of [[0, 0], [-1, -1], [2, -3]] as const){
                expect(childrenSum(source, level, x, y)).toBeCloseTo(source.treesOf(level, x, y), 6)
            }
        }
    })

    it("a massif → its forests take its trees, rounded each", () => {
        const source = new ForestSource(new WorldGenerator(5))
        for(const [x, y] of [[0, 0], [-1, -2], [3, 1]] as const){
            expect(Math.abs(childrenSum(source, 2, x, y) - source.treesOf(2, x, y))).toBeLessThanOrEqual(8)
        }
    })

    it("the same cell asked twice → the same records, trees named by their forest", () => {
        const source = new ForestSource(new WorldGenerator(5))
        const again = new ForestSource(new WorldGenerator(5))
        for(const level of LEVELS){
            expect(source.objectsOf(level.index, -2, 3)).toEqual(again.objectsOf(level.index, -2, 3))
        }
        for(const tree of source.objectsOf(0, -2, 3)) expect(tree.fields.forest).toBe("forest:-2:3")
        expect(source.objectsOf(WORLD_LEVEL.index, 0, 0)).toEqual([])
    })
})
