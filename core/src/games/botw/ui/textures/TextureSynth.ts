import { hashCell } from "../../../../engine/math"

/**
 * A picture being painted by numbers: red, green, blue, alpha and a height for each texel, all from 0 to 1,
 * the colors in sRGB. The height is what the light reads to show bumps.
 */
export class Canvas {

    /** The side, in texels: a canvas is square. */
    public readonly size: number

    public readonly r: Float32Array
    public readonly g: Float32Array
    public readonly b: Float32Array
    public readonly a: Float32Array
    public readonly height: Float32Array

    constructor(size: number){
        if(!(Number.isInteger(size) && size > 0)) throw new Error(`A canvas has a whole size, not ${size}.`)
        this.size = size
        const count = size * size
        this.r = new Float32Array(count)
        this.g = new Float32Array(count)
        this.b = new Float32Array(count)
        this.a = new Float32Array(count).fill(1)
        this.height = new Float32Array(count)
    }


    /**
     * Paint every texel. The function gets the place of the texel from 0 to 1 on both sides, and writes in
     * `out`, which holds what the texel has so far.
     */
    public paint(paint: (u: number, v: number, out: Texel) => void): this {
        const { size } = this
        const texel: Texel = { r: 0, g: 0, b: 0, a: 1, height: 0 }
        for(let y = 0; y < size; y++){
            for(let x = 0; x < size; x++){
                const at = y * size + x
                texel.r = this.r[at]
                texel.g = this.g[at]
                texel.b = this.b[at]
                texel.a = this.a[at]
                texel.height = this.height[at]
                paint((x + 0.5) / size, (y + 0.5) / size, texel)
                this.r[at] = clamp01(texel.r)
                this.g[at] = clamp01(texel.g)
                this.b[at] = clamp01(texel.b)
                this.a[at] = clamp01(texel.a)
                this.height[at] = clamp01(texel.height)
            }
        }
        return this
    }

    /** The texel at whole coordinates, which wrap around: the canvas tiles. */
    public index(x: number, y: number): number {
        const { size } = this
        return ((y % size + size) % size) * size + ((x % size + size) % size)
    }
}

/** What a texel holds while being painted. */
export interface Texel {
    r: number
    g: number
    b: number
    a: number
    height: number
}

/**
 * Value noise that tiles: a hash at each whole point of a grid of `period` cells, blended smoothly between,
 * the grid wrapping so the noise at `x = 1` is the noise at `x = 0`. From 0 to 1.
 *
 * @param u - From 0 to 1 across the tile.
 * @param period - How many cells across the tile.
 * @param periodV - How many cells down the tile, for a noise stretched one way: `period` by default.
 */
export function tileNoise(seed: number, u: number, v: number, period: number, periodV = period): number {
    const x = u * period
    const y = v * periodV
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = smooth(x - ix)
    const fy = smooth(y - iy)
    const x0 = wrap(ix, period)
    const x1 = wrap(ix + 1, period)
    const y0 = wrap(iy, periodV) * period
    const y1 = wrap(iy + 1, periodV) * period
    const grid = lattice(seed, period, periodV)
    const top = lerp(grid[y0 + x0], grid[y0 + x1], fx)
    const bottom = lerp(grid[y1 + x0], grid[y1 + x1], fx)
    return lerp(top, bottom, fy)
}

/** The hashes of the grids of noise used so far, by seed, then by periods: `period × 2¹⁶ + periodV`. */
const LATTICES = new Map<number, Map<number, Float32Array>>()

/** The hash at each whole point of a grid of noise, computed once. */
function lattice(seed: number, period: number, periodV: number): Float32Array {
    let bySeed = LATTICES.get(seed)
    if(!bySeed){
        // Painting the atlas needs a few hundred grids; past that, they are freed.
        if(LATTICES.size > 256) LATTICES.clear()
        bySeed = new Map()
        LATTICES.set(seed, bySeed)
    }
    const key = period * 65536 + periodV
    let grid = bySeed.get(key)
    if(!grid){
        grid = new Float32Array(period * periodV)
        for(let y = 0; y < periodV; y++){
            for(let x = 0; x < period; x++) grid[y * period + x] = hashCell(seed, x, y, 7)
        }
        bySeed.set(key, grid)
    }
    return grid
}

/**
 * Fractal noise that tiles: `octaves` noises, each with twice the cells and half the strength. From 0 to 1.
 */
export function tileFbm(
    seed: number, u: number, v: number, period: number, octaves: number, gain = 0.5, periodV = period,
): number {
    let sum = 0
    let strength = 1
    let total = 0
    let cells = period
    let cellsV = periodV
    for(let octave = 0; octave < octaves; octave++){
        sum += tileNoise(seed + octave * 131, u, v, cells, cellsV) * strength
        total += strength
        strength *= gain
        cells *= 2
        cellsV *= 2
    }
    return sum / total
}

/** What cellular noise finds around a point. */
export interface Cells {
    /** The distance to the nearest point and to the second nearest, in cells. */
    f1: number
    f2: number

    /** A number from 0 to 1 for the nearest cell, the same over all of it. */
    id: number
}

/**
 * Cellular noise that tiles: a point in each of `period` × `period` cells, and how far the nearest ones are.
 * Stones, cobbles and cracks come out of it.
 */
export function tileCells(
    seed: number, u: number, v: number, period: number, out: Cells, jitter = 0.9,
): Cells {
    const x = u * period
    const y = v * period
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const grid = lattice(seed, period * 3, period)
    let f1 = Infinity
    let f2 = Infinity
    let id = 0
    for(let j = -1; j <= 1; j++){
        for(let i = -1; i <= 1; i++){
            const cell = wrap(iy + j, period) * period * 3 + wrap(ix + i, period) * 3
            const px = ix + i + 0.5 + (grid[cell] - 0.5) * jitter
            const py = iy + j + 0.5 + (grid[cell + 1] - 0.5) * jitter
            const dx = px - x
            const dy = py - y
            const d = Math.sqrt(dx * dx + dy * dy)
            if(d < f1){
                f2 = f1
                f1 = d
                id = grid[cell + 2]
            } else if(d < f2){
                f2 = d
            }
        }
    }
    out.f1 = f1
    out.f2 = f2
    out.id = id
    return out
}

/** A wave from 0 to 1 that tiles `count` times across the tile. */
export function stripes(u: number, count: number): number {
    return 0.5 + 0.5 * Math.sin(u * count * 2 * Math.PI)
}

export function smooth(t: number): number {
    return t * t * (3 - 2 * t)
}

export function smoothstep(low: number, high: number, value: number): number {
    return smooth(clamp01((value - low) / (high - low)))
}

export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t
}

export function clamp01(value: number): number {
    return value < 0 ? 0 : value > 1 ? 1 : value
}

/** A whole number brought into 0 to `period`. */
function wrap(value: number, period: number): number {
    return ((value % period) + period) % period
}
