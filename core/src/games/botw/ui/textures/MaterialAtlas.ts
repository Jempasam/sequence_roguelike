import type { PixelData } from "../../../../engine/image"
import { MATERIALS } from "./patterns"
import { Canvas } from "./TextureSynth"

/** The tiles of the atlas on a side. */
export const ATLAS_TILES = 4

/** The side of a cell of the atlas, in texels, padding included. */
export const ATLAS_CELL = 256

/** The padding around the picture of a tile, copied from its other side, so the mipmaps do not bleed. */
export const ATLAS_PAD = 16

/** The side of the picture of a tile, in texels. */
export const ATLAS_CONTENT = ATLAS_CELL - 2 * ATLAS_PAD

/** The side of the atlas, in texels: a power of two, for the mipmaps. */
export const ATLAS_SIZE = ATLAS_TILES * ATLAS_CELL

/** The pictures of the atlas: the colors, and the heights the light reads to show bumps. */
export interface AtlasImages {
    /** The colors in sRGB, and the opacity of foliage; opaque elsewhere. */
    readonly albedo: PixelData

    /** The height of each texel, grey. */
    readonly relief: PixelData
}

/**
 * Paint every material of {@link MATERIALS} into an atlas of {@link ATLAS_TILES} × {@link ATLAS_TILES}
 * tiles, the same each time from the seed.
 *
 * @remarks
 * Each picture tiles, and is surrounded by a padding taken from its opposite sides, so a shader that
 * wraps the coordinates inside a tile reads no texel of a neighbor, even from a smaller mipmap.
 *
 * @param only - Paint only the tiles of these indices, leaving the others black: for tests.
 */
export function paintAtlas(seed: number, only?: readonly number[]): AtlasImages {
    const albedo = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4)
    const relief = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4)
    MATERIALS.forEach((material, index) => {
        if(only && !only.includes(index)) return
        const canvas = new Canvas(ATLAS_CONTENT)
        material.paint(canvas, seed * 977 + index * 7919)
        const left = (index % ATLAS_TILES) * ATLAS_CELL
        const top = Math.floor(index / ATLAS_TILES) * ATLAS_CELL
        for(let y = 0; y < ATLAS_CELL; y++){
            for(let x = 0; x < ATLAS_CELL; x++){
                const from = canvas.index(x - ATLAS_PAD, y - ATLAS_PAD)
                const to = ((top + y) * ATLAS_SIZE + left + x) * 4
                albedo[to] = byte(canvas.r[from])
                albedo[to + 1] = byte(canvas.g[from])
                albedo[to + 2] = byte(canvas.b[from])
                albedo[to + 3] = material.cutout ? byte(canvas.a[from]) : 255
                const h = byte(canvas.height[from])
                relief[to] = h
                relief[to + 1] = h
                relief[to + 2] = h
                relief[to + 3] = 255
            }
        }
    })
    return {
        albedo: { width: ATLAS_SIZE, height: ATLAS_SIZE, data: albedo },
        relief: { width: ATLAS_SIZE, height: ATLAS_SIZE, data: relief },
    }
}

function byte(value: number): number {
    return Math.round(value * 255)
}
