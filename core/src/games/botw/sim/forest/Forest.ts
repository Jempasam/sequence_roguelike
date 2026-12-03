import { hash32, hashCell } from "../../../../engine/math"
import type { ObjectInstance, ObjectKind } from "../objects/ObjectKind"
import { TREE } from "../objects/ObjectKinds"
import type { Surface } from "../layers/SurfaceEngine"
import { CHUNK_SIZE } from "../world/ChunkTerrain"
import type { Biome } from "../world/ChunkTerrain"
import type { WorldGround } from "../world/WorldGround"

/** The radius of a forest, in metres: wider than half a chunk, so the forests of neighbours overlap. */
export const FOREST_RADIUS = CHUNK_SIZE * 0.75

/**
 * How many more spots a forest tries than its kind gives a chunk. A point lies in as many forests on average
 * as a disk covers chunks, so a forest tries the spots of a whole chunk: those kept a margin from its edges.
 */
export const FOREST_ATTEMPTS = (CHUNK_SIZE / (CHUNK_SIZE - 3)) ** 2

/** A number mixed into the hash of the forests, never changed. */
const FOREST_SALT = 101

/** The forest of a chunk: a disk of trees around a point of the chunk, spilling over its neighbours. */
export interface Forest {

    /** Its stable id, from its chunk. */
    readonly id: string
    readonly cx: number
    readonly cy: number

    /** Its middle, in metres, inside its chunk. */
    readonly x: number
    readonly y: number
    readonly radius: number
}

/** The forest a chunk holds. */
export function forestOf(seed: number, cx: number, cy: number): Forest {
    const base = hash32(seed, cx, cy, FOREST_SALT)
    return {
        id: `forest:${cx}:${cy}`,
        cx,
        cy,
        x: (cx + hashCell(base, 0, 0, 1)) * CHUNK_SIZE,
        y: (cy + hashCell(base, 0, 1, 1)) * CHUNK_SIZE,
        radius: FOREST_RADIUS,
    }
}

/** The ground the trees are planted on: `WorldGround`, or a made-up one. */
export type ForestGround = Pick<WorldGround, "heightAt" | "biomeAt">

/** How many points of a disk its density is estimated from: rings of samples around the middle. */
const DENSITY_RINGS = [{ share: 0, count: 1 }, { share: 0.65, count: 6 }]

/**
 * How much of a full forest the surface lets grow in a disk, from 0 to 1, without planting it: the chance of
 * the biome where the ground is gentle enough, averaged over a few points of the disk.
 * A test checks it against the trees planted, over many forests.
 */
export function estimateDensity(
    surface: Surface, x: number, y: number, radius: number, kind: ObjectKind = TREE,
): number {
    let sum = 0
    let count = 0
    for(const ring of DENSITY_RINGS){
        for(let n = 0; n < ring.count; n++){
            const angle = (n + ring.share) / ring.count * 2 * Math.PI
            const px = x + Math.cos(angle) * ring.share * radius
            const py = y + Math.sin(angle) * ring.share * radius
            sum += surfaceChance(surface, px, py, kind)
            count++
        }
    }
    return sum / count
}

/** The chance a spot of the surface holds a tree: that of its biome, none where the ground is too steep. */
export function surfaceChance(surface: Surface, x: number, y: number, kind: ObjectKind = TREE): number {
    const height = surface.height(x, y)
    const slope = Math.hypot(surface.height(x + 1, y) - height, surface.height(x, y + 1) - height)
    return slope > kind.maxSlope ? 0 : kind.chance[surface.biome(x, y, height)] ?? 0
}

/** How many trees a forest holds on flat ground all of one biome, the most trees like. */
export function fullForestCount(kind: ObjectKind = TREE): number {
    let count = FULL_COUNTS.get(kind)
    if(count === undefined){
        const biomes = Object.entries(kind.chance)
        const best = biomes.reduce((a, b) => (b[1] ?? 0) > (a[1] ?? 0) ? b : a)[0] as Biome
        const flat: ForestGround = { heightAt: () => 0, biomeAt: () => best }
        const forest: Forest = { id: "full", cx: 0, cy: 0, x: 0, y: 0, radius: FOREST_RADIUS }
        count = plantForest(0, forest, flat, () => false, kind).length
        FULL_COUNTS.set(kind, count)
    }
    return count
}

const FULL_COUNTS = new Map<ObjectKind, number>()

/**
 * The trees of a forest: the same ones each time, from the seed alone, each named by the forest and the spot
 * that holds it.
 *
 * @remarks
 * A spot is tried in the disk; it holds a tree if the biome under it likes trees, the ground is gentle,
 * nothing placed before trees is in the way and no tree of the same forest is too near. The trees of two
 * forests do not see each other: where forests overlap, their trees mingle.
 *
 * @param blocked - Whether a point is taken, by a building or by an object placed before trees.
 * @param kind - The kind of the trees, which gives their biomes, slope, spacing and sizes.
 * @param count - How many trees the forest holds at most: the number its level declares. Fewer may find
 * room; the forest then learns it from its trees, as it would learn of a tree cut.
 */
export function plantForest(
    seed: number, forest: Forest, ground: ForestGround, blocked: (x: number, y: number) => boolean,
    kind: ObjectKind = TREE, count = Infinity,
): ObjectInstance[] {
    const base = hash32(seed, forest.cx, forest.cy, kind.index)
    const trees: ObjectInstance[] = []
    const attempts = Math.round(kind.attempts * FOREST_ATTEMPTS)
    for(let attempt = 0; attempt < attempts && trees.length < count; attempt++){
        const angle = hashCell(base, attempt, 0, 1) * 2 * Math.PI
        const distance = Math.sqrt(hashCell(base, attempt, 1, 1)) * forest.radius
        const x = forest.x + Math.cos(angle) * distance
        const y = forest.y + Math.sin(angle) * distance
        const chance = kind.chance[ground.biomeAt(x, y)] ?? 0
        if(hashCell(base, attempt, 2, 1) >= chance) continue
        if(slopeAt(ground, x, y) > kind.maxSlope || blocked(x, y)) continue
        const scale = kind.minScale + hashCell(base, attempt, 3, 1) * (kind.maxScale - kind.minScale)
        if(trees.some(tree => Math.hypot(tree.x - x, tree.y - y) < kind.spacing)) continue
        trees.push({
            id: `${forest.id}:${attempt}`,
            kind,
            x,
            y,
            z: ground.heightAt(x, y),
            scale,
            yaw: hashCell(base, attempt, 4, 1) * 2 * Math.PI,
            variant: hashCell(base, attempt, 5, 1),
        })
    }
    return trees
}

/** How steep the ground is at a point. */
function slopeAt(ground: ForestGround, x: number, y: number): number {
    const dx = ground.heightAt(x + 1, y) - ground.heightAt(x - 1, y)
    const dy = ground.heightAt(x, y + 1) - ground.heightAt(x, y - 1)
    return Math.hypot(dx, dy) / 2
}
