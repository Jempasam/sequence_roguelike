import { CHUNK_CELLS, CHUNK_SIZE, chunkHeightAt } from "./ChunkTerrain"
import type { Biome } from "./ChunkTerrain"
import type { WorldGenerator } from "./WorldGenerator"

/** How many samples a side holds: the cells, a last corner, and a margin of one, as a chunk. */
const GRID = CHUNK_CELLS + 3

/**
 * The ground of a chunk read from the generator only where it is asked, without building the chunk: what
 * places the objects of a chunk far away.
 *
 * @remarks
 * It gives exactly what a `ChunkTerrain` built by the generator gives: the heights are the samples of the
 * generator at each metre, rounded to 32-bit floats as a chunk stores them, the triangles are cut the same,
 * and the biome of a sample is read from that rounded height. So the objects placed on it are the very ones
 * placed on the chunk, when it is built.
 */
export class LazyChunkGround {

    public readonly cx: number
    public readonly cy: number

    constructor(generator: WorldGenerator, cx: number, cy: number){
        this.#generator = generator
        this.cx = cx
        this.cy = cy
    }


    public get originX(): number { return this.cx * CHUNK_SIZE }

    public get originY(): number { return this.cy * CHUNK_SIZE }

    /** The height of a sample, from -1 to `CHUNK_CELLS + 1` along each axis. */
    public sample(i: number, j: number): number {
        const at = (j + 1) * GRID + i + 1
        let height = this.#heights[at]
        if(Number.isNaN(height)){
            height = Math.fround(this.#generator.height(this.originX + i, this.originY + j))
            this.#heights[at] = height
        }
        return height
    }

    /** The biome of a sample inside the chunk. */
    public biomeOf(i: number, j: number): Biome {
        return this.#generator.biome(this.originX + i, this.originY + j, this.sample(i, j))
    }

    /** The height of the ground at a point, as the triangles of the chunk have it. */
    public heightAt(x: number, y: number): number {
        return chunkHeightAt(this, x, y)
    }


    readonly #generator: WorldGenerator
    readonly #heights = new Float64Array(GRID * GRID).fill(NaN)
}
