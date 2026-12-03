import { Color, hashCell } from "../../../../engine/math"
import type { MeshBuilder } from "../../../../engine/gpu"
import { CHUNK_CELLS, SEA_LEVEL } from "../../sim/world"
import type { ChunkTerrain } from "../../sim/world"
import { groundLayersInto } from "./terrainColor"
import type { GroundLayers } from "./terrainColor"

/** How far down a skirt hangs, in metres, besides the stride: more than a coarse level can be off. */
const SKIRT_DEPTH = 1.5

/** The cells of the water of a chunk, in samples: coarse, since it is flat. */
const WATER_STRIDE = 4

/** The color of shallow water, and of deep water, which it reaches at {@link WATER_DEEP} metres. */
const SHALLOW = new Color(0.25, 0.58, 0.66)
const DEEP = new Color(0.08, 0.24, 0.44)
const WATER_DEEP = 4

/** The surface the material of the ground reads as water. */
export const WATER_SURFACE = -3

/**
 * Add the water of a chunk to a builder: a flat sheet at the sea level, over the cells where the ground goes
 * under it, lighter where it is shallow. Nothing when the chunk is dry.
 */
export function addWaterMesh(builder: MeshBuilder, terrain: ChunkTerrain): void {
    if(terrain.minHeight >= SEA_LEVEL) return
    const cells = CHUNK_CELLS / WATER_STRIDE
    const size = cells + 1
    const ox = terrain.originX
    const oy = terrain.originY
    const wet: boolean[] = []
    for(let j = 0; j < cells; j++){
        for(let i = 0; i < cells; i++){
            let low = Infinity
            for(let b = 0; b <= WATER_STRIDE; b++){
                for(let a = 0; a <= WATER_STRIDE; a++){
                    low = Math.min(low, terrain.sample(i * WATER_STRIDE + a, j * WATER_STRIDE + b))
                }
            }
            wet.push(low < SEA_LEVEL)
        }
    }
    const base = builder.begin(size * size)
    builder.surface = WATER_SURFACE
    for(let j = 0; j < size; j++){
        for(let i = 0; i < size; i++){
            const depth = SEA_LEVEL - terrain.sample(i * WATER_STRIDE, j * WATER_STRIDE)
            const t = Math.min(1, Math.max(0, depth / WATER_DEEP))
            builder.point(
                ox + i * WATER_STRIDE, oy + j * WATER_STRIDE, SEA_LEVEL, 0, 0, 1, 0, 0,
                SHALLOW.r + (DEEP.r - SHALLOW.r) * t,
                SHALLOW.g + (DEEP.g - SHALLOW.g) * t,
                SHALLOW.b + (DEEP.b - SHALLOW.b) * t,
                1,
            )
        }
    }
    builder.surface = 0
    for(let j = 0; j < cells; j++){
        for(let i = 0; i < cells; i++){
            if(!wet[j * cells + i]) continue
            const a = base + j * size + i
            builder.triangle(a, a + 1, a + size + 1)
            builder.triangle(a, a + size + 1, a + size)
        }
    }
}

/** Layers to be filled by {@link groundLayersInto}. */
export function emptyLayers(): GroundLayers {
    return { r: 1, g: 1, b: 1, rock: 0, sand: 0, snow: 0, dirt: 0 }
}

/**
 * Add a vertex of ground with its texture layers, as the material of the ground reads them: the tint as
 * the color, rock and sand as the texture coordinates, earth less snow as the surface (the two never meet).
 */
export function addGroundPoint(
    builder: MeshBuilder, x: number, y: number, z: number, nx: number, ny: number, nz: number,
    layers: GroundLayers,
): void {
    builder.surface = layers.dirt - layers.snow
    builder.point(x, y, z, nx, ny, nz, layers.rock, layers.sand, layers.r, layers.g, layers.b, 1)
    builder.surface = 0
}

/**
 * Add the ground of a chunk to a builder, as a grid of triangles.
 *
 * @remarks
 * The vertices are in world coordinates, so the builder's transform should be the identity. A `stride` of 2
 * takes a sample out of two, a quarter of the triangles for a ground still as true at a distance. The
 * normals come from the margin of the heights, so the chunks light the same on both sides of their border.
 *
 * With `skirts`, a wall hangs from each edge of the grid, colored and lit like the edge itself. Next to a
 * chunk of another stride the edges do not meet exactly, and the skirt closes the crack between them.
 *
 * @param stride - The samples between two vertices: a divisor of `CHUNK_CELLS`.
 * @param skirts - Hang a skirt from the edges?
 */
export function addTerrainMesh(
    builder: MeshBuilder, terrain: ChunkTerrain, stride: number, skirts = false,
): void {
    if(!(Number.isInteger(stride) && stride >= 1 && CHUNK_CELLS % stride === 0)) {
        throw new Error(`A terrain stride divides ${CHUNK_CELLS}, not ${stride}.`)
    }
    const cells = CHUNK_CELLS / stride
    const size = cells + 1
    const base = builder.begin(size * size + (skirts ? 4 * size : 0))
    const layers = emptyLayers()
    const normal = [0, 0, 1]
    const ox = terrain.originX
    const oy = terrain.originY

    /** Add the vertex of a sample, dropped by some metres for a skirt. */
    const emit = (si: number, sj: number, drop: number): void => {
        terrain.normalInto(si, sj, normal)
        const slope = Math.sqrt(1 - normal[2] * normal[2]) / normal[2]
        const jitter = hashCell(1, ox + si, oy + sj, 3)
        groundLayersInto(terrain.biomeOf(si, sj), slope, jitter, layers)
        const z = terrain.sample(si, sj) - drop
        addGroundPoint(builder, ox + si, oy + sj, z, normal[0], normal[1], normal[2], layers)
    }

    for(let j = 0; j < size; j++){
        for(let i = 0; i < size; i++) emit(i * stride, j * stride, 0)
    }
    for(let j = 0; j < cells; j++){
        for(let i = 0; i < cells; i++){
            const a = base + j * size + i
            builder.triangle(a, a + 1, a + size + 1)
            builder.triangle(a, a + size + 1, a + size)
        }
    }
    if(!skirts) return

    const drop = SKIRT_DEPTH + stride
    // Four runs of skirt vertices, one under each edge: north, south, west, east.
    const edges: ((k: number) => [number, number])[] = [
        k => [k * stride, 0],
        k => [k * stride, CHUNK_CELLS],
        k => [0, k * stride],
        k => [CHUNK_CELLS, k * stride],
    ]
    const mainIndex: ((k: number) => number)[] = [
        k => base + k,
        k => base + cells * size + k,
        k => base + k * size,
        k => base + k * size + cells,
    ]
    for(let e = 0; e < 4; e++){
        const skirt = base + size * size + e * size
        for(let k = 0; k < size; k++) emit(...edges[e](k), drop)
        for(let k = 0; k < cells; k++){
            const top = mainIndex[e](k)
            const nextTop = mainIndex[e](k + 1)
            builder.triangle(top, nextTop, skirt + k)
            builder.triangle(nextTop, skirt + k + 1, skirt + k)
        }
    }
}
