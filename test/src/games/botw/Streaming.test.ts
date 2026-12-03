import { describe, expect, test } from "vitest"
import { Vec3 } from "@game/core-src/engine/math/Vec3"
import { CharacterController, FIXED_STEP, RADIUS } from "@game/core-src/games/botw/sim/physics"
import { OBJECT_KINDS, TREE } from "@game/core-src/games/botw/sim/objects/ObjectKinds"
import { spawnObjects } from "@game/core-src/games/botw/sim/objects/ObjectSpawner"
import { CHUNK_SIZE, chunkOf } from "@game/core-src/games/botw/sim/world/ChunkTerrain"
import { forestOf } from "@game/core-src/games/botw/sim/forest/Forest"
import { ChunkStreamer } from "@game/core-src/games/botw/sim/world/ChunkStreamer"
import type { LoadedChunk, StreamConfig } from "@game/core-src/games/botw/sim/world/ChunkStreamer"
import { WorldGenerator } from "@game/core-src/games/botw/sim/world/WorldGenerator"
import { WorldGround } from "@game/core-src/games/botw/sim/world/WorldGround"
import type { ChunkTerrain } from "@game/core-src/games/botw/sim/world/ChunkTerrain"
import type { ObjectInstance, ObjectKind } from "@game/core-src/games/botw/sim/objects/ObjectKind"

// --- Fixture builders ---

const world = new WorldGenerator(1207)

const CONFIG: StreamConfig = { loadRadius: 2, unloadRadius: 3, activeRadius: 1, loadsPerUpdate: 1 }

/** A forest chunk of the world, found by looking: the first with many trees. */
function forestChunk(): { cx: number, cy: number } {
    for(let cy = -20; cy <= 20; cy++){
        for(let cx = -20; cx <= 20; cx++){
            const trees = spawn(world.chunk(cx, cy)).filter(o => o.kind === TREE)
            if(trees.length > 20) return { cx, cy }
        }
    }
    throw new Error("The test world has no forest within 20 chunks.")
}

/** The objects of a chunk of the test world. */
function spawn(terrain: ChunkTerrain, kinds?: readonly ObjectKind[]): ObjectInstance[] {
    return spawnObjects(world.seed, terrain, new WorldGround(world, terrain), kinds)
}

// --- Tests ---

describe("spawnObjects", () => {
    const { cx, cy } = forestChunk()
    const terrain = world.chunk(cx, cy)

    test("a chunk twice → the same objects, in the same order", () => {
        expect(spawn(terrain)).toEqual(spawn(world.chunk(cx, cy)))
    })

    test("another seed → other objects", () => {
        const other = spawnObjects(world.seed + 1, terrain, new WorldGround(world, terrain))
        expect(other).not.toEqual(spawn(terrain))
    })

    test("every object but trees → stands inside its chunk, on the ground", () => {
        for(const object of spawn(terrain).filter(object => object.kind !== TREE)){
            expect(object.x).toBeGreaterThanOrEqual(cx * CHUNK_SIZE)
            expect(object.x).toBeLessThan((cx + 1) * CHUNK_SIZE)
            expect(object.y).toBeGreaterThanOrEqual(cy * CHUNK_SIZE)
            expect(object.y).toBeLessThan((cy + 1) * CHUNK_SIZE)
            expect(object.z).toBeCloseTo(terrain.heightAt(object.x, object.y), 9)
        }
    })

    test("trees → inside the disk of the forest of the chunk, on the ground of the chunk under them", () => {
        const forest = forestOf(world.seed, cx, cy)
        for(const tree of spawn(terrain).filter(object => object.kind === TREE)){
            expect(Math.hypot(tree.x - forest.x, tree.y - forest.y)).toBeLessThanOrEqual(forest.radius)
            const under = chunkOf(tree.x, tree.y)
            expect(tree.z).toBeCloseTo(world.chunk(under.cx, under.cy).heightAt(tree.x, tree.y), 9)
        }
    })

    test("a forest → spills over the neighbouring chunks", () => {
        let spilled = 0
        for(let i = -3; i <= 3; i++){
            const chunk = world.chunk(cx + i, cy)
            for(const tree of spawn(chunk).filter(object => object.kind === TREE)){
                const under = chunkOf(tree.x, tree.y)
                if(under.cx !== cx + i || under.cy !== cy) spilled++
            }
        }
        expect(spilled).toBeGreaterThan(0)
    })

    test("the names → are unique and tell the chunk, or the forest for trees", () => {
        const ids = spawn(terrain).map(object => object.id)
        expect(new Set(ids).size).toBe(ids.length)
        for(const object of spawn(terrain)){
            const prefix = object.kind === TREE ? `forest:${cx}:${cy}:` : `${cx}:${cy}:${object.kind.id}:`
            expect(object.id.startsWith(prefix)).toBe(true)
        }
    })

    test("objects not chosen → leave the names of the others as they were", () => {
        const all = spawn(terrain).map(object => object.id)
        const without = spawn(terrain, OBJECT_KINDS.filter(kind => kind.id !== "chest")).map(object => object.id)
        for(const id of without.filter(id => !id.includes("rock"))) expect(all).toContain(id)
    })

    test("two trees → never closer than the spacing of the kind", () => {
        const trees = spawn(terrain).filter(object => object.kind === TREE)
        for(const a of trees){
            for(const b of trees){
                if(a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(TREE.spacing)
            }
        }
    })

    test("trees → only on the biomes that take them, and never on steep ground", () => {
        for(const tree of spawn(terrain).filter(object => object.kind === TREE)){
            expect(["forest", "meadow", "hills"]).toContain(world.biome(tree.x, tree.y))
            expect(world.slope(tree.x, tree.y)).toBeLessThan(TREE.maxSlope + 0.2)
        }
    })

    test("the sea → holds no object", () => {
        for(const object of spawn(terrain)) expect(object.z).toBeGreaterThan(0)
    })

    test("a kind taken out → the others stay where they were", () => {
        const all = spawn(terrain)
        const without = spawn(terrain, OBJECT_KINDS.filter(kind => kind !== TREE))
        const rocks = all.filter(object => object.kind.id === "rock").map(({ x, y }) => [x, y])
        const rocksWithout = without.filter(object => object.kind.id === "rock").map(({ x, y }) => [x, y])
        // Without the trees, rocks may take the places the trees kept them from, never lose theirs.
        for(const rock of rocks) expect(rocksWithout).toContainEqual(rock)
    })

    test("a kind with a chance of 0 everywhere → none", () => {
        const never = { ...TREE, chance: {} }
        expect(spawn(terrain, [never])).toEqual([])
    })
})

describe("ChunkStreamer", () => {
    function streamer(): { streamer: ChunkStreamer, loaded: LoadedChunk[], unloaded: LoadedChunk[] } {
        const loaded: LoadedChunk[] = []
        const unloaded: LoadedChunk[] = []
        const instance = new ChunkStreamer(world, CONFIG, {
            chunkLoaded: chunk => loaded.push(chunk),
            chunkUnloaded: chunk => unloaded.push(chunk),
        })
        return { streamer: instance, loaded, unloaded }
    }

    test("one update → loads one chunk, the one the player is in", () => {
        const { streamer: s, loaded } = streamer()
        expect(s.update(10, 10)).toBe(1)
        expect(loaded.map(chunk => [chunk.terrain.cx, chunk.terrain.cy])).toEqual([[0, 0]])
    })

    test("updates → fill the square around the player, nearest first", () => {
        const { streamer: s, loaded } = streamer()
        for(let i = 0; i < 40; i++) s.update(10, 10)
        expect(s.count).toBe(25)
        const rings = loaded.map(chunk => chunk.ring)
        expect(rings).toEqual([...rings].sort((a, b) => a - b))
    })

    test("a budget → never exceeded", () => {
        const { streamer: s } = streamer()
        expect(s.update(0, 0, 3)).toBe(3)
        expect(s.update(0, 0, 0)).toBe(0)
        expect(s.count).toBe(3)
    })

    test("the player moves on → the chunks left far behind are freed, told to the listener", () => {
        const { streamer: s, unloaded } = streamer()
        for(let i = 0; i < 30; i++) s.update(10, 10)
        for(let i = 0; i < 60; i++) s.update(10 + 20 * CHUNK_SIZE, 10)
        expect(unloaded.length).toBeGreaterThan(0)
        for(const chunk of s.chunks.values()) expect(chunk.ring).toBeLessThanOrEqual(CONFIG.unloadRadius)
    })

    test("the edge of the loaded world walked back and forth → loads and frees nothing", () => {
        const { streamer: s, loaded, unloaded } = streamer()
        for(let i = 0; i < 40; i++) s.update(CHUNK_SIZE - 1, 10)
        const before = loaded.length
        for(let i = 0; i < 20; i++){
            s.update(CHUNK_SIZE + 1, 10)
            s.update(CHUNK_SIZE - 1, 10)
        }
        // One step across the border loads the new row; going back loads and frees nothing more.
        expect(unloaded.length).toBe(0)
        expect(loaded.length).toBeLessThanOrEqual(before + 5)
    })

    test("active chunks → the ones within the active radius", () => {
        const { streamer: s } = streamer()
        for(let i = 0; i < 40; i++) s.update(10, 10)
        for(const chunk of s.chunks.values()) expect(chunk.active).toBe(chunk.ring <= CONFIG.activeRadius)
    })

    test("the height of the ground → the loaded chunk's where there is one, else the generator's", () => {
        const { streamer: s } = streamer()
        s.update(10, 10)
        expect(s.heightAt(10.5, 10.5)).toBeCloseTo(world.height(10.5, 10.5), 0)
        expect(s.heightAt(9000, 9000)).toBe(world.height(9000, 9000))
    })

    test("an unload radius not beyond the load radius → refused", () => {
        expect(() => new ChunkStreamer(world, { ...CONFIG, unloadRadius: 2 })).toThrow()
    })
})

describe("solid objects", () => {
    test("a body pushed into a tree → comes out at the radius of both", () => {
        const { cx, cy } = forestChunk()
        const s = new ChunkStreamer(world, CONFIG)
        for(let i = 0; i < 30; i++) s.update(cx * CHUNK_SIZE + 32, cy * CHUNK_SIZE + 32)
        const objects = s.at(cx, cy)!.objects
        const around = [-1, 0, 1].flatMap(j => [-1, 0, 1].flatMap(i => s.at(cx + i, cy + j)?.objects ?? []))
        const alone = (o: typeof objects[number]): boolean => around.every(other => other === o
            || Math.hypot(other.x - o.x, other.y - o.y) > 4 * TREE.radius * TREE.maxScale + 2 * RADIUS)
        const tree = objects.find(object => object.kind === TREE && alone(object))!
        const body = new Vec3(tree.x + 0.1, tree.y, tree.z)
        expect(s.collide(body, RADIUS)).toBe(true)
        expect(Math.hypot(body.x - tree.x, body.y - tree.y)).toBeCloseTo(TREE.radius * tree.scale + RADIUS, 6)
    })

    test("a body above an object → passes over it", () => {
        const { cx, cy } = forestChunk()
        const s = new ChunkStreamer(world, CONFIG)
        for(let i = 0; i < 30; i++) s.update(cx * CHUNK_SIZE + 32, cy * CHUNK_SIZE + 32)
        const tree = s.at(cx, cy)!.objects.find(object => object.kind === TREE)!
        const body = new Vec3(tree.x, tree.y, tree.z + 100)
        expect(s.collide(body, RADIUS)).toBe(false)
    })

    test("a body in an inactive chunk → not stopped", () => {
        const { cx, cy } = forestChunk()
        const s = new ChunkStreamer(world, CONFIG)
        for(let i = 0; i < 30; i++) s.update(cx * CHUNK_SIZE + 32, cy * CHUNK_SIZE + 32)
        const chunk = s.at(cx, cy)!
        chunk.active = false
        const tree = chunk.objects.find(object => object.kind === TREE)!
        expect(s.collide(new Vec3(tree.x, tree.y, tree.z), RADIUS)).toBe(false)
    })

    test("a character walking into a tree → stops against it and does not pass through", () => {
        const { cx, cy } = forestChunk()
        const s = new ChunkStreamer(world, CONFIG)
        for(let i = 0; i < 30; i++) s.update(cx * CHUNK_SIZE + 32, cy * CHUNK_SIZE + 32)
        const tree = s.at(cx, cy)!.objects.find(object => object.kind === TREE)!
        const body = new CharacterController()
        body.teleport(tree.x - 3, tree.y, s.heightAt(tree.x - 3, tree.y))
        const still = { directionX: 0, directionY: 0, run: false, jump: false }
        const east = { directionX: 1, directionY: 0, run: true, jump: false }
        for(let i = 0; i < 20; i++) body.step(FIXED_STEP, still, s)
        let closest = Infinity
        for(let i = 0; i < 240; i++){
            body.step(FIXED_STEP, east, s)
            closest = Math.min(closest, Math.hypot(body.position.x - tree.x, body.position.y - tree.y))
        }
        expect(closest).toBeGreaterThan(TREE.radius * tree.scale + RADIUS - 0.05)
    })
})
