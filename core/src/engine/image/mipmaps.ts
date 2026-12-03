import type { PixelData } from "./PixelData"
import { shrinkPixels } from "./shrinkPixels"

/**
 * The chain of mipmaps of an image cut out by its alpha, from the image down to a single pixel, each level
 * keeping the coverage of the image.
 *
 * @remarks
 * Averaging an alpha that a shader cuts at a threshold thins what it shows at each level: leaves and twigs
 * fade out in the distance. Here each level is the alpha-weighted average of the one above
 * ({@link shrinkPixels}), then its alpha is scaled, tile by tile, so the share of texels over the threshold
 * is the one of the image. An atlas of pictures keeps the coverage of each of its pictures.
 *
 * @param pixels - The image: a square whose side is a power of two.
 * @param cutoff - The alpha, from 0 to 1, under which the shader cuts.
 * @param tiles - How many pictures the atlas has on a side, a power of two: 1, the whole image, by default.
 * @throws {@link Error} When the image is not a square whose side is a power of two.
 */
export function cutoutMipmaps(pixels: PixelData, cutoff: number, tiles = 1): PixelData[] {
    checkSquare(pixels)
    const threshold = Math.round(cutoff * 255)
    const tilesX = tiles
    const tilesY = tiles
    const wanted = coverages(pixels, tilesX, tilesY, threshold)
    const levels = [pixels]
    let level = pixels
    while(level.width > 1 || level.height > 1){
        level = halve(level)
        keepCoverage(level, tilesX, tilesY, threshold, wanted)
        levels.push(level)
    }
    return levels
}

/**
 * The chain of mipmaps of a map of normals, each texel `n * 0.5 + 0.5`, from the image down to a single
 * pixel: averaged by the alpha, then made unit length again, so the light does not dim in the distance.
 * The levels are opaque.
 *
 * @throws {@link Error} When the image is not a square whose side is a power of two.
 */
export function normalMipmaps(pixels: PixelData): PixelData[] {
    checkSquare(pixels)
    const levels = [opaque(pixels)]
    let level = pixels
    while(level.width > 1 || level.height > 1){
        level = halve(level)
        const { data } = level
        for(let i = 0; i < data.length; i += 4){
            const x = data[i] / 127.5 - 1
            const y = data[i + 1] / 127.5 - 1
            const z = data[i + 2] / 127.5 - 1
            const length = Math.hypot(x, y, z)
            if(length > 0){
                data[i] = Math.round((x / length + 1) * 127.5)
                data[i + 1] = Math.round((y / length + 1) * 127.5)
                data[i + 2] = Math.round((z / length + 1) * 127.5)
            }
        }
        levels.push(opaque(level))
    }
    return levels
}

/** An image half as large on each side. */
function halve(pixels: PixelData): PixelData {
    return shrinkPixels(pixels, 2)
}

/** Throw unless the image is a square whose side is a power of two. */
function checkSquare(pixels: PixelData): void {
    const { width, height } = pixels
    if(width !== height || !isPowerOfTwo(width)){
        throw new Error(`An image of ${width}×${height} gets no mipmaps here: it must be a square whose side`
            + " is a power of two.")
    }
}

/** The share of texels over the threshold in each tile. */
function coverages(pixels: PixelData, tilesX: number, tilesY: number, threshold: number): number[] {
    const result: number[] = []
    forEachTile(pixels, tilesX, tilesY, alphas => {
        let over = 0
        for(const alpha of alphas) if(alpha >= threshold) over++
        result.push(alphas.length > 0 ? over / alphas.length : 0)
    })
    return result
}

/** Scale the alpha of each tile so as many of its texels are over the threshold as wanted. */
function keepCoverage(
    pixels: PixelData, tilesX: number, tilesY: number, threshold: number, wanted: number[],
): void {
    const { data, width } = pixels
    let index = 0
    const tileWidth = Math.max(1, Math.floor(pixels.width / tilesX))
    const tileHeight = Math.max(1, Math.floor(pixels.height / tilesY))
    forEachTile(pixels, tilesX, tilesY, (alphas, left, top) => {
        const goal = wanted[index++]
        if(goal <= 0 || alphas.length === 0) return
        // The alpha of the texel ranked at the goal is brought onto the threshold.
        const sorted = [...alphas].sort((a, b) => b - a)
        const rank = Math.min(sorted.length - 1, Math.max(0, Math.round(goal * sorted.length) - 1))
        const pivot = sorted[rank]
        if(pivot <= 0) return
        const scale = threshold / pivot
        for(let y = top; y < top + tileHeight && y < pixels.height; y++){
            for(let x = left; x < left + tileWidth && x < width; x++){
                const at = (y * width + x) * 4 + 3
                data[at] = Math.min(255, Math.round(data[at] * scale))
            }
        }
    })
}

function forEachTile(
    pixels: PixelData, tilesX: number, tilesY: number,
    visit: (alphas: number[], left: number, top: number) => void,
): void {
    const tileWidth = Math.max(1, Math.floor(pixels.width / tilesX))
    const tileHeight = Math.max(1, Math.floor(pixels.height / tilesY))
    for(let ty = 0; ty < tilesY; ty++){
        for(let tx = 0; tx < tilesX; tx++){
            const left = tx * tileWidth
            const top = ty * tileHeight
            const alphas: number[] = []
            for(let y = top; y < top + tileHeight && y < pixels.height; y++){
                for(let x = left; x < left + tileWidth && x < pixels.width; x++){
                    alphas.push(pixels.data[(y * pixels.width + x) * 4 + 3])
                }
            }
            visit(alphas, left, top)
        }
    }
}

function opaque(pixels: PixelData): PixelData {
    const data = pixels.data.slice()
    for(let i = 3; i < data.length; i += 4) data[i] = 255
    return { width: pixels.width, height: pixels.height, data }
}

function isPowerOfTwo(value: number): boolean {
    return value > 0 && (value & (value - 1)) === 0
}
