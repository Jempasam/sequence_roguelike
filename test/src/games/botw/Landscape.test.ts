import { describe, expect, test } from "vitest"
import { Gpu } from "@game/core-src/engine/gpu/Gpu"
import { MeshBuilder } from "@game/core-src/engine/gpu/MeshBuilder"
import { createLitMaterial } from "@game/core-src/engine/gpu/LitMaterial"
import { pushOutOfStructure, STRUCTURE_CELL } from "@game/core-src/games/botw/sim/structures/Structure"
import type { Structure } from "@game/core-src/games/botw/sim/structures/Structure"
import { WorldGenerator } from "@game/core-src/games/botw/sim/world/WorldGenerator"
import { addDetails } from "@game/core-src/games/botw/ui/render/detailMeshes"
import { HORIZON_STEPS, HorizonRenderer } from "@game/core-src/games/botw/ui/render/HorizonRenderer"
import { STRUCTURE_REACH, StructureRenderer } from "@game/core-src/games/botw/ui/render/StructureRenderer"
import { addWaterMesh } from "@game/core-src/games/botw/ui/render/TerrainMesh"

import { fakeGfx, fakeGl } from "../../fixtures/fakeGl"

// --- Fixture builders ---

const world = new WorldGenerator(1207)

function gpu(): Gpu {
    return new Gpu(fakeGfx(fakeGl().gl))
}

/** The buildings of a large square of the world. */
function structures(): Structure[] {
    return world.structuresAround(0, 0, 8 * STRUCTURE_CELL)
}

// --- Tests ---

describe("Structures", () => {
    test("a large square → has towers and castles, at most one a cell", () => {
        const found = structures()
        const kinds = new Set(found.map(structure => structure.kind))
        expect(kinds).toContain("tower")
        expect(kinds).toContain("castle")
        expect(new Set(found.map(structure => structure.id)).size).toBe(found.length)
    })

    test("a building → stands on dry ground, flattened under it", () => {
        for(const structure of structures()){
            expect(structure.z).toBeGreaterThan(0)
            const h = world.height(structure.x + structure.radius * 0.7, structure.y)
            expect(h).toBeCloseTo(structure.z, 5)
        }
    })

    test("the same seed → the same buildings", () => {
        const again = new WorldGenerator(1207).structuresAround(0, 0, 8 * STRUCTURE_CELL)
        expect(again.map(s => [s.id, s.x, s.y])).toEqual(structures().map(s => [s.id, s.x, s.y]))
    })

    test("a body walking into a wall → pushed out of it", () => {
        const castle = structures().find(structure => structure.kind === "castle")!
        const position = { x: castle.x, y: castle.y - 25, z: castle.z }
        expect(pushOutOfStructure(castle, position, 0.35)).toBe(true)
        expect(pushOutOfStructure(castle, position, 0.35)).toBe(false)
    })

    test("a body at the gate of a castle → walks through", () => {
        const castle = structures().find(structure => structure.kind === "castle")!
        const position = { x: castle.x, y: castle.y + 25, z: castle.z }
        expect(pushOutOfStructure(castle, position, 0.35)).toBe(false)
    })

    test("the spawn point → not on a building", () => {
        const spawn = world.spawnPoint()
        expect(world.inStructure(spawn.x, spawn.y)).toBe(false)
    })
})

describe("HorizonRenderer", () => {
    test("built at once → every ring, out to kilometres", () => {
        const horizon = new HorizonRenderer(gpu(), createLitMaterial(gpu()), world)
        horizon.complete(0, 0)
        expect(horizon.ringCount).toBe(HORIZON_STEPS.length)
        expect(horizon.busy).toBe(false)
        expect(HorizonRenderer.reach).toBeGreaterThan(10000)
        expect(horizon.triangles).toBeGreaterThan(0)
    })

    test("a short move → nothing built again; a long one → the rings follow over some updates", () => {
        const horizon = new HorizonRenderer(gpu(), createLitMaterial(gpu()), world)
        horizon.complete(0, 0)
        const before = horizon.triangles
        horizon.update(5, 5)
        expect(horizon.busy).toBe(false)
        expect(horizon.triangles).toBe(before)
        horizon.update(3000, 0)
        expect(horizon.busy).toBe(true)
        expect(horizon.ringCount).toBe(HORIZON_STEPS.length)
        for(let i = 0; i < 400 && horizon.busy; i++) horizon.update(3000, 0)
        expect(horizon.busy).toBe(false)
    })
})

describe("StructureRenderer", () => {
    test("near the buildings → draws them, within reach only", () => {
        const renderer = new StructureRenderer(gpu(), createLitMaterial(gpu()), world)
        renderer.update(0, 0)
        expect(renderer.count).toBeGreaterThan(0)
        expect(renderer.triangles).toBeGreaterThan(0)
        let near = 0
        let far = 0
        renderer.draw({ model: () => { near++ } } as never, true)
        renderer.draw({ model: () => { far++ } } as never, false)
        expect(far).toBeGreaterThan(near)
        expect(STRUCTURE_REACH).toBeGreaterThan(1000)
    })
})

describe("Details and water", () => {
    test("a grassy chunk → many small things, none on a building", () => {
        const spawn = world.spawnPoint()
        const chunk = world.chunk(Math.floor(spawn.x / 64), Math.floor(spawn.y / 64))
        const count = addDetails(new MeshBuilder(), chunk, world.seed)
        expect(count).toBeGreaterThan(50)
        expect(addDetails(new MeshBuilder(), chunk, world.seed, () => true)).toBe(0)
    })

    test("a dry chunk → no water; a chunk of sea → a sheet of water", () => {
        const spawn = world.spawnPoint()
        const dry = new MeshBuilder()
        addWaterMesh(dry, world.chunk(Math.floor(spawn.x / 64), Math.floor(spawn.y / 64)))
        expect(dry.triangleCount).toBe(0)
        let wet: MeshBuilder | null = null
        for(let i = 0; i < 400 && !wet; i++){
            const cx = (i % 20) - 10
            const cy = Math.floor(i / 20) - 10
            const chunk = world.chunk(cx * 7, cy * 7)
            if(chunk.maxHeight < 0){
                wet = new MeshBuilder()
                addWaterMesh(wet, chunk)
            }
        }
        expect(wet?.triangleCount).toBe(2 * 16 * 16)
    })
})
