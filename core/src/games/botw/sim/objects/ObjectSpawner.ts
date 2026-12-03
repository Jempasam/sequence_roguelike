import { hash32, hashCell } from "../../../../engine/math"
import { forestOf, plantForest } from "../forest/Forest"
import { CHUNK_CELLS } from "../world/ChunkTerrain"
import type { Biome } from "../world/ChunkTerrain"
import type { WorldGround } from "../world/WorldGround"
import type { ObjectInstance, ObjectKind } from "./ObjectKind"
import { OBJECT_KINDS } from "./ObjectKinds"

/** How far from the edge of a chunk an object stays, so the objects of two chunks do not overlap much. */
const MARGIN = 1.5

/** The width over which the slope of the ground is measured, in metres. */
const SLOPE_SPAN = 1

/**
 * The ground of a chunk the objects are placed on: a built `ChunkTerrain`, or one read from the generator
 * without building it, which places the same objects.
 */
export interface SpawnGround {
    readonly cx: number
    readonly cy: number
    readonly originX: number
    readonly originY: number

    /** The biome of a sample of the chunk, from 0 to `CHUNK_CELLS` along each axis. */
    biomeOf(i: number, j: number): Biome

    heightAt(x: number, y: number): number
}

/** What a spot taken by an object leaves around it: its place and how far from it nothing else is placed. */
interface Taken {
    readonly x: number
    readonly y: number
    readonly clearance: number
}

/**
 * Places the objects of a chunk: the same ones each time, from the seed alone.
 *
 * @remarks
 * Each kind gets its own run of hashed numbers from the seed, the chunk and the kind, so changing one kind
 * leaves the others where they were. A spot is tried a number of times; it holds an object if its biome likes
 * it, the ground is gentle enough and nothing is too near. Trees are the forest of the chunk, in a disk
 * that may spill over the neighbours (see `plantForest`). Every object has a stable name: its chunk, its kind
 * and the spot that holds it, or its forest and its spot for a tree.
 *
 * @param ground - The ground around the chunk, which the trees spilling over stand on.
 * @param trees - How many trees the forest of the chunk declares (`ForestSource.treesOf`), at most planted.
 */
export function spawnObjects(
    seed: number, terrain: SpawnGround, ground: WorldGround, kinds: readonly ObjectKind[] = OBJECT_KINDS,
    blocked: (x: number, y: number) => boolean = () => false, trees = Infinity,
): ObjectInstance[] {
    const objects: ObjectInstance[] = []
    const taken: Taken[] = []
    const { cx, cy, originX, originY } = terrain
    const room = CHUNK_CELLS - 2 * MARGIN
    for(const kind of kinds){
        if(kind.id === "tree"){
            const free = (x: number, y: number): boolean =>
                blocked(x, y) || isCrowded(x, y, kind.spacing, [], taken)
            const planted = plantForest(seed, forestOf(seed, cx, cy), ground, free, kind, trees)
            objects.push(...planted)
            taken.push(...planted.map(tree => ({ x: tree.x, y: tree.y, clearance: kind.spacing })))
            continue
        }
        const base = hash32(seed, cx, cy, kind.index)
        const placed: Taken[] = []
        for(let attempt = 0; attempt < kind.attempts; attempt++){
            const x = originX + MARGIN + hashCell(base, attempt, 0, 1) * room
            const y = originY + MARGIN + hashCell(base, attempt, 1, 1) * room
            const biome = terrain.biomeOf(Math.round(x - originX), Math.round(y - originY))
            const chance = kind.chance[biome] ?? 0
            if(hashCell(base, attempt, 2, 1) >= chance) continue
            if(slopeAt(terrain, x, y) > kind.maxSlope || blocked(x, y)) continue
            const scale = kind.minScale + hashCell(base, attempt, 3, 1) * (kind.maxScale - kind.minScale)
            const clearance = Math.max(kind.spacing, kind.radius * scale * 2)
            if(isCrowded(x, y, clearance, placed, taken)) continue
            const spot = { x, y, clearance }
            placed.push(spot)
            objects.push({
                id: `${cx}:${cy}:${kind.id}:${attempt}`,
                kind,
                x, y,
                z: terrain.heightAt(x, y),
                scale,
                yaw: hashCell(base, attempt, 4, 1) * 2 * Math.PI,
                variant: hashCell(base, attempt, 5, 1),
            })
        }
        taken.push(...placed)
    }
    return objects
}

/** How steep the ground is at a point of a chunk. */
function slopeAt(terrain: SpawnGround, x: number, y: number): number {
    const dx = terrain.heightAt(x + SLOPE_SPAN, y) - terrain.heightAt(x - SLOPE_SPAN, y)
    const dy = terrain.heightAt(x, y + SLOPE_SPAN) - terrain.heightAt(x, y - SLOPE_SPAN)
    return Math.hypot(dx, dy) / (2 * SLOPE_SPAN)
}

/**
 * Is a spot too near another? Objects of the same kind keep the spacing of the kind between them, and an
 * object of another kind half the smaller of the two clearances, so a rock never sits in a trunk.
 */
function isCrowded(
    x: number, y: number, clearance: number, same: readonly Taken[], others: readonly Taken[],
): boolean {
    for(const spot of same){
        if(Math.hypot(spot.x - x, spot.y - y) < Math.max(spot.clearance, clearance)) return true
    }
    for(const spot of others){
        if(Math.hypot(spot.x - x, spot.y - y) < Math.min(spot.clearance, clearance) / 2) return true
    }
    return false
}
