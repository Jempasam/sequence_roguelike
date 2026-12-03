import type { Biome } from "../world/ChunkTerrain"
import type { Level } from "./Level"
import type { ObjectRecord } from "./LayerObject"

/** The surface of the world as the engines read it, anywhere and without building a chunk: the generator. */
export interface Surface {
    height(x: number, y: number): number

    /** @param height - The height of the ground there, which the caller usually has already. */
    biome(x: number, y: number, height?: number): Biome
}

/**
 * What a system holds in a cell of any size, made from the surface sampled across the cell: the definition
 * the system gives its parametric levels, the ones between L2 and the world.
 */
export interface SurfaceEngine {

    /** The objects of the system a cell holds at the start, with ids stable across calls. */
    objectsOf(level: Level, x: number, y: number): readonly ObjectRecord[]
}

/**
 * Points spread evenly over a square: the middles of a grid of `count` by `count`.
 *
 * @param x0 - The west side of the square.
 * @param y0 - The north side of the square.
 */
export function gridSamples(x0: number, y0: number, size: number, count: number): { x: number, y: number }[] {
    const samples: { x: number, y: number }[] = []
    for(let j = 0; j < count; j++){
        for(let i = 0; i < count; i++){
            samples.push({ x: x0 + (i + 0.5) / count * size, y: y0 + (j + 0.5) / count * size })
        }
    }
    return samples
}
