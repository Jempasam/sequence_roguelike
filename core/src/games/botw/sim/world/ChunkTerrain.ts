/** The side of a chunk of the world, in metres. */
export const CHUNK_SIZE = 64

/** How many cells a chunk has along a side: the ground is sampled once a metre. */
export const CHUNK_CELLS = 64

/** The kinds of ground, each with its own colors and, later, its own plants. */
export type Biome = "water" | "beach" | "meadow" | "forest" | "desert" | "rock" | "snow" | "hills"

/** The biomes in the order a chunk stores them: a biome is kept as its index. */
export const BIOMES: readonly Biome[] = ["water", "beach", "meadow", "forest", "desert", "rock", "snow", "hills"]

/** How many samples a side of the grid of heights holds: the cells, a last corner, and a margin of one. */
const GRID = CHUNK_CELLS + 3

/** The place of a chunk in the grid of the world. */
export interface ChunkCoord {
    readonly cx: number
    readonly cy: number
}

/** The chunk a point of the world is in. */
export function chunkOf(x: number, y: number): ChunkCoord {
    return { cx: Math.floor(x / CHUNK_SIZE), cy: Math.floor(y / CHUNK_SIZE) }
}

/**
 * The ground of one chunk: its height and its biome at each metre.
 *
 * @remarks
 * The heights have a margin of one sample all around, which the neighbors share, so the normal of an edge
 * vertex is the same from both sides and no seam shows in the light. Sample `(i, j)` is at
 * `(cx * CHUNK_SIZE + i, cy * CHUNK_SIZE + j)` for `i` and `j` from -1 to `CHUNK_CELLS + 1`.
 */
export class ChunkTerrain {

    /** The chunk. */
    public readonly cx: number
    public readonly cy: number

    /** The heights of the samples, row after row, margin included. */
    public readonly heights = new Float32Array(GRID * GRID)

    /** The biomes of the samples inside the chunk, as indices of {@link BIOMES}, `CHUNK_CELLS + 1` a side. */
    public readonly biomes = new Uint8Array((CHUNK_CELLS + 1) ** 2)

    constructor(cx: number, cy: number){
        this.cx = cx
        this.cy = cy
    }


    /** The lowest height of the chunk, in metres. */
    public get minHeight(): number {
        this.#measure()
        return this.#min
    }

    /** The highest height of the chunk, in metres. */
    public get maxHeight(): number {
        this.#measure()
        return this.#max
    }

    /** The world position of the first sample, along x. */
    public get originX(): number { return this.cx * CHUNK_SIZE }

    /** The world position of the first sample, along y. */
    public get originY(): number { return this.cy * CHUNK_SIZE }

    /** Set the height of a sample. */
    public setHeight(i: number, j: number, height: number): void {
        this.heights[(j + 1) * GRID + i + 1] = height
        this.#min = NaN
    }

    /** The height of a sample, from -1 to `CHUNK_CELLS + 1` along each axis. */
    public sample(i: number, j: number): number {
        return this.heights[(j + 1) * GRID + i + 1]
    }

    /** Set the biome of a sample inside the chunk. */
    public setBiome(i: number, j: number, biome: Biome): void {
        this.biomes[j * (CHUNK_CELLS + 1) + i] = BIOMES.indexOf(biome)
    }

    /** The biome of a sample inside the chunk. */
    public biomeOf(i: number, j: number): Biome {
        return BIOMES[this.biomes[j * (CHUNK_CELLS + 1) + i]]
    }

    /**
     * The height of the ground at a point of the world, the one the drawn triangles have: the cells are cut
     * from their top left corner to their bottom right one. A point outside the chunk takes the nearest.
     */
    public heightAt(x: number, y: number): number {
        return chunkHeightAt(this, x, y)
    }

    /**
     * The unit normal of the ground at a sample, from the heights around it.
     *
     * @param out - Where to put it: three numbers.
     */
    public normalInto(i: number, j: number, out: number[]): void {
        const dx = (this.sample(i + 1, j) - this.sample(i - 1, j)) / 2
        const dy = (this.sample(i, j + 1) - this.sample(i, j - 1)) / 2
        const length = Math.hypot(dx, dy, 1)
        out[0] = -dx / length
        out[1] = -dy / length
        out[2] = 1 / length
    }


    #min = NaN
    #max = NaN

    /** Find the lowest and highest heights, once, and again after a height was set. */
    #measure(): void {
        if(!Number.isNaN(this.#min)) return
        let low = Infinity
        let high = -Infinity
        for(const height of this.heights){
            if(height < low) low = height
            if(height > high) high = height
        }
        this.#min = low
        this.#max = high
    }
}

/** What the height of a point of a chunk is read from: its origin and its samples. */
export interface ChunkSamples {
    readonly originX: number
    readonly originY: number
    sample(i: number, j: number): number
}

/**
 * The height of the ground at a point of the world, from the samples of its chunk: the cells are cut from
 * their top left corner to their bottom right one, as the drawn triangles are. A point outside the chunk
 * takes the nearest.
 */
export function chunkHeightAt(chunk: ChunkSamples, x: number, y: number): number {
    const gx = clamp(x - chunk.originX, 0, CHUNK_CELLS)
    const gy = clamp(y - chunk.originY, 0, CHUNK_CELLS)
    const i = Math.min(CHUNK_CELLS - 1, Math.floor(gx))
    const j = Math.min(CHUNK_CELLS - 1, Math.floor(gy))
    const u = gx - i
    const v = gy - j
    const h00 = chunk.sample(i, j)
    const h11 = chunk.sample(i + 1, j + 1)
    if(u >= v) return h00 + u * (chunk.sample(i + 1, j) - h00) + v * (h11 - chunk.sample(i + 1, j))
    return h00 + u * (h11 - chunk.sample(i, j + 1)) + v * (chunk.sample(i, j + 1) - h00)
}

function clamp(value: number, low: number, high: number): number {
    return Math.min(high, Math.max(low, value))
}
