import { describe, expect, test } from "vitest"
import { MeshBuilder } from "@game/core-src/engine/gpu/MeshBuilder"
import { OBJECT_KINDS, TREE } from "@game/core-src/games/botw/sim/objects/ObjectKinds"
import type { ObjectInstance, ObjectKind } from "@game/core-src/games/botw/sim/objects/ObjectKind"
import {
    bakeImpostors, IMPOSTOR_COUNT, IMPOSTOR_FRAME, IMPOSTOR_FRAMES, IMPOSTOR_SIZE, IMPOSTOR_VIEWS,
} from "@game/core-src/games/botw/ui/models/impostors"
import { treeTemplate } from "@game/core-src/games/botw/ui/models/trees"
import { paintAtlas } from "@game/core-src/games/botw/ui/textures/MaterialAtlas"
import { MATERIALS } from "@game/core-src/games/botw/ui/textures/patterns"
import { lookOf, OBJECT_LEVELS } from "@game/core-src/games/botw/ui/render/objectLods"

// --- Fixture builders ---

const atlas = paintAtlas(7, MATERIALS.map((_, i) => i)).albedo
const baked = bakeImpostors(atlas)

function object(kind: ObjectKind, variant = 0.3): ObjectInstance {
    return { id: "0:0:0", kind, x: 10, y: 20, z: 3, scale: 1.2, yaw: 0.5, variant }
}

/** What an object adds at a level: the triangles of meshes and of billboards. */
function added(instance: ObjectInstance, level: number): { meshes: number, billboards: number } {
    const meshes = new MeshBuilder()
    const billboards = new MeshBuilder()
    lookOf(instance, level)?.add({ meshes, billboards, impostors: baked.bounds }, instance)
    return { meshes: meshes.triangleCount, billboards: billboards.triangleCount }
}

// --- Tests ---

describe("impostors", () => {
    test("every view of every shape → a picture of some coverage, inside the margin of its frame", () => {
        expect(IMPOSTOR_COUNT * IMPOSTOR_VIEWS).toBeLessThanOrEqual(IMPOSTOR_FRAMES * IMPOSTOR_FRAMES)
        for(let frame = 0; frame < IMPOSTOR_COUNT * IMPOSTOR_VIEWS; frame++){
            const left = (frame % IMPOSTOR_FRAMES) * IMPOSTOR_FRAME
            const top = Math.floor(frame / IMPOSTOR_FRAMES) * IMPOSTOR_FRAME
            let covered = 0
            let onBorder = 0
            for(let y = 0; y < IMPOSTOR_FRAME; y++){
                for(let x = 0; x < IMPOSTOR_FRAME; x++){
                    if(baked.albedo.data[((top + y) * IMPOSTOR_SIZE + left + x) * 4 + 3] === 0) continue
                    covered++
                    if(x === 0 || y === 0 || x === IMPOSTOR_FRAME - 1 || y === IMPOSTOR_FRAME - 1) onBorder++
                }
            }
            expect(covered, `frame ${frame}`).toBeGreaterThan(200)
            expect(onBorder, `frame ${frame}`).toBe(0)
        }
    })

    test("a tree → its frame as tall as the tree, as wide as its crown", () => {
        const fir = treeTemplate("conifer", 0.05, 0)
        let high = 0
        for(const { vertices } of fir.parts){
            for(let i = 2; i < vertices.length; i += 9) high = Math.max(high, vertices[i])
        }
        const [bounds] = baked.bounds
        expect(bounds.bottom + bounds.height).toBeCloseTo(high, 5)
        expect(bounds.halfWidth).toBeGreaterThan(1)
    })
})

describe("object looks", () => {
    test("a tree → finer meshes first, then a single billboard card", () => {
        const tree = object(TREE)
        const triangles = [0, 1, 2].map(level => added(tree, level).meshes)
        expect(triangles[0]).toBeGreaterThan(triangles[1])
        expect(triangles[1]).toBeGreaterThan(triangles[2])
        expect(added(tree, 3)).toEqual({ meshes: 0, billboards: 2 })
    })

    test("a billboard → its corners in whole texture coordinates from 0, which the vertex holds unsigned", () => {
        const tree = object(TREE)
        const billboards = new MeshBuilder()
        lookOf(tree, 3)?.add({ meshes: new MeshBuilder(), billboards, impostors: baked.bounds }, tree)
        const [{ vertices }] = billboards.parts
        for(let i = 0; i < vertices.length; i += 9){
            for(const uv of [vertices[i + 3], vertices[i + 4]]){
                expect(Number.isInteger(uv) && uv >= 0 && uv <= 65535).toBe(true)
            }
        }
    })

    test("every kind → has a look at the finest level", () => {
        for(const kind of OBJECT_KINDS) expect(lookOf(object(kind), 0), kind.id).not.toBeNull()
    })

    test("a level past the last → the look of the last", () => {
        const tree = object(TREE)
        expect(lookOf(tree, OBJECT_LEVELS + 3)).toBe(lookOf(tree, OBJECT_LEVELS - 1))
    })
})
