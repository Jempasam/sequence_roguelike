import { Color } from "../../../../engine/math"
import type { Biome } from "../../sim/world"

const COLORS: Record<Biome, Color> = {
    water: new Color(0.16, 0.34, 0.5),
    beach: new Color(0.78, 0.72, 0.5),
    meadow: new Color(0.38, 0.58, 0.24),
    forest: new Color(0.2, 0.42, 0.2),
    desert: new Color(0.78, 0.62, 0.34),
    rock: new Color(0.5, 0.47, 0.44),
    snow: new Color(0.93, 0.95, 0.98),
    hills: new Color(0.5, 0.6, 0.3),
}

const CLIFF = new Color(0.48, 0.44, 0.4)

/** The slope, rise over a metre, from which ground starts to show bare rock, and where it is all rock. */
const CLIFF_START = 0.55
const CLIFF_END = 1.1

/**
 * The color of a point of ground.
 *
 * @param biome - The biome there.
 * @param slope - The rise over a metre.
 * @param jitter - A number from 0 to 1 that varies the color a little from a point to the next.
 * @param out - The color to set.
 */
export function terrainColorInto(biome: Biome, slope: number, jitter: number, out: Color): void {
    const base = COLORS[biome]
    const cliff = biome === "water" || biome === "snow" ? 0 : clamp01((slope - CLIFF_START) / (CLIFF_END - CLIFF_START))
    const shade = 0.92 + 0.16 * jitter
    out.set(
        (base.r + (CLIFF.r - base.r) * cliff) * shade,
        (base.g + (CLIFF.g - base.g) * cliff) * shade,
        (base.b + (CLIFF.b - base.b) * cliff) * shade,
    )
}

/** How the ground of a point is textured: a tint over the grass, and the weights of the other layers. */
export interface GroundLayers {
    r: number
    g: number
    b: number
    rock: number
    sand: number
    snow: number
    dirt: number
}

/** The layers of each biome, before the cliffs: tint, then rock, sand, snow and earth over the grass. */
const LAYERS: Record<Biome, readonly [number, number, number, number, number, number, number]> = {
    water: [0.75, 0.75, 0.75, 0, 0.7, 0, 0.3],
    beach: [1, 1, 1, 0, 1, 0, 0],
    meadow: [1, 1, 1, 0, 0, 0, 0],
    forest: [0.82, 0.9, 0.8, 0, 0, 0, 0.4],
    desert: [1.05, 0.95, 0.85, 0.12, 0.88, 0, 0],
    rock: [1, 1, 1, 0.85, 0, 0, 0.15],
    snow: [1, 1, 1, 0, 0, 1, 0],
    hills: [1.1, 1.02, 0.82, 0.05, 0, 0, 0.1],
}

/**
 * The texture layers of a point of ground: those of its biome, turned to rock where it is steep.
 *
 * @param slope - The rise over a metre.
 * @param jitter - A number from 0 to 1 that varies the tint a little from a point to the next.
 */
export function groundLayersInto(
    biome: Biome, slope: number, jitter: number, out: GroundLayers,
): GroundLayers {
    const [r, g, b, rock, sand, snow, dirt] = LAYERS[biome]
    const cliff = biome === "water" ? 0 : clamp01((slope - CLIFF_START) / (CLIFF_END - CLIFF_START))
    const keep = 1 - cliff
    const shade = 0.94 + 0.12 * jitter
    out.r = r * shade
    out.g = g * shade
    out.b = b * shade
    out.rock = rock * keep + cliff
    out.sand = sand * keep
    out.snow = snow * keep
    out.dirt = dirt * keep
    return out
}

function clamp01(value: number): number {
    return Math.min(1, Math.max(0, value))
}
