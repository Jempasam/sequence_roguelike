import type { PixelData } from "../../../../engine/image"
import { Canvas, lerp, tileCells, tileNoise } from "./TextureSynth"
import type { Cells } from "./TextureSynth"

/** The side of the texture of the roof of a forest, in texels. */
export const CANOPY_TEXELS = 256

/** How many metres of the world the texture covers: it repeats that often. */
export const CANOPY_METRES = 24

/** How many crowns the texture has on a side. */
const CROWNS = 6

/** The pictures of the roof of a forest: its colors, and its heights for the light. */
export interface CanopyImages {
    readonly albedo: PixelData
    readonly relief: PixelData
}

/**
 * Paint the roof of a forest seen from above or from afar: rounded crowns packed side by side, each a dome
 * lit by its height, of slightly different greens, with dark gaps between them. It tiles. Its mean color is
 * the one of the crowns of the trees, `crown` (from 0 to 1), so the roof looks as the forest it stands for.
 */
export function paintCanopy(seed: number, crown: readonly [number, number, number]): CanopyImages {
    const cells: Cells = { f1: 0, f2: 0, id: 0 }
    const canvas = new Canvas(CANOPY_TEXELS).paint((u, v, out) => {
        tileCells(seed, u, v, CROWNS, cells, 0.85)
        // The edge between two crowns is where the two nearest points are as near.
        const edge = cells.f2 - cells.f1
        const dome = Math.sqrt(Math.max(0, 1 - Math.min(1, cells.f1 / 0.62) ** 2))
        const leafy = tileNoise(seed + 1, u, v, 64)
        const hue = cells.id
        const shade = 0.45 + 0.55 * dome
        out.r = lerp(0.1, 0.2, hue) * shade * (0.85 + 0.3 * leafy)
        out.g = lerp(0.22, 0.34, hue) * shade * (0.85 + 0.3 * leafy)
        out.b = lerp(0.07, 0.12, hue) * shade
        out.a = 1
        out.height = dome * Math.min(1, edge * 4) * (0.8 + 0.2 * leafy)
    })
    const count = CANOPY_TEXELS * CANOPY_TEXELS
    const channels = [canvas.r, canvas.g, canvas.b]
    const gains = channels.map((channel, c) => crown[c]! * count / Math.max(1e-6, sumOf(channel, count)))
    const albedo = new Uint8Array(count * 4)
    const relief = new Uint8Array(count * 4)
    for(let i = 0; i < count; i++){
        albedo.set([
            byte(canvas.r[i]! * gains[0]!), byte(canvas.g[i]! * gains[1]!),
            byte(canvas.b[i]! * gains[2]!), 255,
        ], i * 4)
        const h = byte(canvas.height[i])
        relief.set([h, h, h, 255], i * 4)
    }
    return {
        albedo: { width: CANOPY_TEXELS, height: CANOPY_TEXELS, data: albedo },
        relief: { width: CANOPY_TEXELS, height: CANOPY_TEXELS, data: relief },
    }
}

function sumOf(channel: ArrayLike<number>, count: number): number {
    let sum = 0
    for(let i = 0; i < count; i++) sum += channel[i]!
    return sum
}

function byte(value: number): number {
    return Math.round(Math.min(1, Math.max(0, value)) * 255)
}
