import { describe, expect, test } from "vitest"
import { MeshBuilder } from "@game/core-src/engine/gpu/MeshBuilder"
import { CHUNK_CELLS, CHUNK_SIZE, chunkOf } from "@game/core-src/games/botw/sim/world/ChunkTerrain"
import type { ChunkTerrain } from "@game/core-src/games/botw/sim/world/ChunkTerrain"
import { WorldGenerator } from "@game/core-src/games/botw/sim/world/WorldGenerator"
import { addTerrainMesh } from "@game/core-src/games/botw/ui/render/TerrainMesh"

// --- Fixture builders ---

/** The chunk at the origin, its heights replaced by a function of the sample column. */
function filled(world: WorldGenerator, height: (i: number, j: number) => number): ChunkTerrain {
    const chunk = world.chunk(0, 0)
    for(let j = -1; j <= CHUNK_CELLS + 1; j++){
        for(let i = -1; i <= CHUNK_CELLS + 1; i++) chunk.setHeight(i, j, height(i, j))
    }
    return chunk
}

// --- Tests ---

describe("WorldGenerator", () => {
    test("the same seed → the same ground, point for point", () => {
        const a = new WorldGenerator(5)
        const b = new WorldGenerator(5)
        for(const [x, y] of [[0, 0], [123.4, -987.6], [-5000, 3200]]){
            expect(a.height(x, y)).toBe(b.height(x, y))
        }
    })

    test("two seeds → two different grounds", () => {
        const a = new WorldGenerator(5)
        const b = new WorldGenerator(6)
        let same = 0
        for(let i = 0; i < 50; i++) if(a.height(i * 37, i * 11) === b.height(i * 37, i * 11)) same++
        expect(same).toBeLessThan(5)
    })

    test("the ground → stays within a kilometre, with seas and land", () => {
        const world = new WorldGenerator(1207)
        let low = Infinity
        let high = -Infinity
        for(let i = 0; i < 4000; i++){
            const h = world.height((i % 63) * 97 - 3000, Math.floor(i / 63) * 97 - 3000)
            low = Math.min(low, h)
            high = Math.max(high, h)
        }
        expect(low).toBeLessThan(0)
        expect(high).toBeGreaterThan(30)
        expect(low).toBeGreaterThan(-200)
        expect(high).toBeLessThan(1000)
    })

    test("the ground → is continuous: a step of a decimetre moves it by less than two metres, even on a cliff", () => {
        const world = new WorldGenerator(1207)
        for(let i = 0; i < 200; i++){
            const x = i * 53.3 - 4000
            expect(Math.abs(world.height(x + 0.1, 77) - world.height(x, 77))).toBeLessThan(2)
        }
    })

    test("low ground → water below the sea, then a beach, snow far above", () => {
        const world = new WorldGenerator(1)
        expect(world.biome(0, 0, -3)).toBe("water")
        expect(world.biome(0, 0, 0.5)).toBe("beach")
        expect(world.biome(0, 0, 180)).toBe("rock")
        expect(world.biome(0, 0, 300)).toBe("snow")
    })

    test("a large stretch → has mountains, hills, and water inland: rivers or lakes", () => {
        const world = new WorldGenerator(1207)
        const seen = new Set<string>()
        let inland = 0
        for(let i = 0; i < 6400; i++){
            const x = (i % 80) * 60 - 2400
            const y = Math.floor(i / 80) * 60 - 2400
            seen.add(world.biome(x, y))
            if(world.water(x, y) > 0.5 && world.land(x, y) > 3) inland++
        }
        expect(seen).toContain("hills")
        expect(seen).toContain("rock")
        expect(inland).toBeGreaterThan(20)
    })

    test("the bed of a river or a lake → under the sea level, so it holds water", () => {
        const world = new WorldGenerator(1207)
        let checked = 0
        for(let i = 0; i < 20000 && checked < 30; i++){
            const x = (i % 141) * 37 - 2600
            const y = Math.floor(i / 141) * 37 - 2600
            if(world.water(x, y) < 0.99 || world.land(x, y) > 25) continue
            expect(world.height(x, y)).toBeLessThan(0)
            expect(world.waterLevel(x, y)).toBe(0)
            checked++
        }
        expect(checked).toBeGreaterThan(10)
    })

    test("dry ground → no water level", () => {
        const world = new WorldGenerator(1207)
        const spawn = world.spawnPoint()
        expect(world.waterLevel(spawn.x, spawn.y)).toBeNull()
    })

    test("the spawn point → is dry, gentle land, the same each time", () => {
        const world = new WorldGenerator(1207)
        const spawn = world.spawnPoint()
        expect(world.height(spawn.x, spawn.y)).toBeGreaterThan(2)
        expect(world.slope(spawn.x, spawn.y)).toBeLessThan(0.25)
        expect(new WorldGenerator(1207).spawnPoint()).toEqual(spawn)
    })
})

describe("ChunkTerrain", () => {
    const world = new WorldGenerator(1207)

    test("a point of the world → belongs to the chunk it falls in, negative ones included", () => {
        expect(chunkOf(0, 0)).toEqual({ cx: 0, cy: 0 })
        expect(chunkOf(CHUNK_SIZE - 0.01, CHUNK_SIZE)).toEqual({ cx: 0, cy: 1 })
        expect(chunkOf(-0.01, -CHUNK_SIZE - 1)).toEqual({ cx: -1, cy: -2 })
    })

    test("a sample → holds the height of the generator at its place", () => {
        const chunk = world.chunk(-2, 3)
        expect(chunk.sample(10, 20)).toBeCloseTo(world.height(-2 * CHUNK_SIZE + 10, 3 * CHUNK_SIZE + 20), 3)
    })

    test("the margin → is the height of the neighbor, so two chunks agree on their border", () => {
        const left = world.chunk(0, 0)
        const right = world.chunk(1, 0)
        for(let j = -1; j <= CHUNK_CELLS + 1; j += 8){
            expect(left.sample(CHUNK_CELLS, j)).toBe(right.sample(0, j))
            expect(left.sample(CHUNK_CELLS + 1, j)).toBe(right.sample(1, j))
        }
    })

    test("heightAt → is the sample at a corner and in between at a middle", () => {
        const chunk = world.chunk(0, 0)
        expect(chunk.heightAt(4, 9)).toBeCloseTo(chunk.sample(4, 9), 5)
        const middle = chunk.heightAt(4.5, 9.5)
        expect(middle).toBeCloseTo((chunk.sample(4, 9) + chunk.sample(5, 10)) / 2, 5)
    })

    test("heightAt → follows the drawn triangles, on both sides of the diagonal", () => {
        const chunk = world.chunk(0, 0)
        const a = chunk.sample(8, 8)
        const b = chunk.sample(9, 8)
        const c = chunk.sample(9, 9)
        const d = chunk.sample(8, 9)
        // Above the diagonal (u >= v): the triangle a, b, c. Below it: a, c, d.
        expect(chunk.heightAt(8.75, 8.25)).toBeCloseTo(a + 0.75 * (b - a) + 0.25 * (c - b), 5)
        expect(chunk.heightAt(8.25, 8.75)).toBeCloseTo(a + 0.25 * (c - d) + 0.75 * (d - a), 5)
    })

    test("heightAt outside the chunk → the nearest edge", () => {
        const chunk = world.chunk(0, 0)
        expect(chunk.heightAt(-50, 10)).toBeCloseTo(chunk.heightAt(0, 10), 5)
    })

    test("a flat ground → a normal straight up", () => {
        const chunk = filled(world, () => 5)
        const normal = [0, 0, 0]
        chunk.normalInto(10, 10, normal)
        expect(normal).toEqual([-0, -0, 1])
    })

    test("a ground rising toward +x → a normal leaning toward -x", () => {
        const chunk = filled(world, i => i)
        const normal = [0, 0, 0]
        chunk.normalInto(10, 10, normal)
        expect(normal[0]).toBeLessThan(0)
        expect(Math.hypot(...normal)).toBeCloseTo(1, 6)
    })
})

describe("addTerrainMesh", () => {
    const chunk = new WorldGenerator(1207).chunk(0, 0)

    test("a stride of 1 → a vertex a metre and two triangles a cell", () => {
        const builder = new MeshBuilder()
        addTerrainMesh(builder, chunk, 1)
        expect(builder.vertexCount).toBe(65 * 65)
        expect(builder.triangleCount).toBe(64 * 64 * 2)
    })

    test("a stride of 2 → a quarter of the triangles", () => {
        const builder = new MeshBuilder()
        addTerrainMesh(builder, chunk, 2)
        expect(builder.triangleCount).toBe(32 * 32 * 2)
    })

    test("a stride that does not divide the chunk → refused", () => {
        expect(() => addTerrainMesh(new MeshBuilder(), chunk, 3)).toThrow()
    })

    test("the triangles → all wind the same way over the grid, as the ones of a box face up do", () => {
        const builder = new MeshBuilder()
        addTerrainMesh(builder, chunk, 4)
        const { vertices, indices } = builder.parts[0]
        const at = (index: number): [number, number] => [vertices[index * 9], vertices[index * 9 + 1]]
        for(let t = 0; t < indices.length; t += 3){
            const [ax, ay] = at(indices[t])
            const [bx, by] = at(indices[t + 1])
            const [cx, cy] = at(indices[t + 2])
            expect((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)).toBeGreaterThan(0)
        }
    })

    test("the normals → are unit and lean up", () => {
        const builder = new MeshBuilder()
        addTerrainMesh(builder, chunk, 4)
        const { data } = builder.parts[0]
        for(let v = 0; v < data.length; v += 4){
            expect(Math.hypot(data[v], data[v + 1], data[v + 2])).toBeCloseTo(1, 5)
            expect(data[v + 2]).toBeGreaterThan(0)
        }
    })
})
