import type { PixelData } from "../../../../engine/image"
import { clamp01, tileFbm } from "./TextureSynth"

/** The side of the noise of the clouds, in texels. */
export const CLOUD_TEXELS = 256

/**
 * Paint the noise the clouds are cut from: their large masses in red, their ragged detail in green. It tiles.
 */
export function paintClouds(seed: number): PixelData {
    const data = new Uint8Array(CLOUD_TEXELS * CLOUD_TEXELS * 4)
    for(let y = 0; y < CLOUD_TEXELS; y++){
        for(let x = 0; x < CLOUD_TEXELS; x++){
            const u = (x + 0.5) / CLOUD_TEXELS
            const v = (y + 0.5) / CLOUD_TEXELS
            const at = (y * CLOUD_TEXELS + x) * 4
            data[at] = spread(tileFbm(seed + 4001, u, v, 5, 5, 0.55))
            data[at + 1] = spread(tileFbm(seed + 4002, u, v, 8, 4, 0.6))
            data[at + 2] = 0
            data[at + 3] = 255
        }
    }
    return { width: CLOUD_TEXELS, height: CLOUD_TEXELS, data }
}

/** A fractal noise, bunched around its middle, spread over the whole of a byte. */
function spread(value: number): number {
    return Math.round(clamp01((value - 0.5) * 1.8 + 0.5) * 255)
}
