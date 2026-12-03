import { hashCell } from "../../../../engine/math"
import { Canvas, clamp01, lerp, smoothstep, tileCells, tileFbm, tileNoise } from "./TextureSynth"
import type { Cells, Texel } from "./TextureSynth"

/** A material of the world, painted procedurally into a tile of the atlas. */
export interface SurfaceMaterial {
    /** The name of the material. */
    readonly id: string

    /** How many metres of the world one tile covers: the texture repeats that often. */
    readonly metres: number

    /** How shiny it is, from 0 (matte) to 1. */
    readonly shine: number

    /** Is it cut out by its alpha, as leaves are? */
    readonly cutout: boolean

    /** Paint the material on a canvas. */
    readonly paint: (canvas: Canvas, seed: number) => void
}

const CELLS: Cells = { f1: 0, f2: 0, id: 0 }

/** A color in sRGB, from 0 to 1. */
type Rgb = [number, number, number]

/** Set the color of a texel from a base color in sRGB, darkened or lightened by a factor. */
function tone(out: Texel, r: number, g: number, b: number, factor = 1): void {
    out.r = r * factor
    out.g = g * factor
    out.b = b * factor
}

/** Blend the color of a texel toward another. */
function mixTo(out: Texel, r: number, g: number, b: number, t: number): void {
    out.r = lerp(out.r, r, t)
    out.g = lerp(out.g, g, t)
    out.b = lerp(out.b, b, t)
}

// TERRAIN //

/** Grass seen from above: blades of many greens over dark soil, with dry patches. */
function grass(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const patch = tileFbm(seed, u, v, 4, 4)
        const blades = tileFbm(seed + 1, u, v, 48, 3, 0.6)
        const fine = tileNoise(seed + 2, u, v, 128)
        const dry = smoothstep(0.55, 0.75, patch)
        tone(out, 0.27, 0.36, 0.15, 0.7 + 0.5 * blades)
        mixTo(out, 0.5, 0.47, 0.28, dry * 0.6)
        mixTo(out, 0.14, 0.12, 0.07, smoothstep(0.35, 0.15, blades) * 0.7)
        out.r *= 0.9 + 0.2 * fine
        out.g *= 0.9 + 0.2 * fine
        out.height = blades * 0.8 + fine * 0.2
    })
}

/** Bare earth with small stones. */
function dirt(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const n = tileFbm(seed, u, v, 6, 5)
        const stones = tileCells(seed + 1, u, v, 24, CELLS, 1)
        const pebble = smoothstep(0.32, 0.22, CELLS.f1) * (CELLS.id > 0.6 ? 1 : 0)
        tone(out, 0.36, 0.28, 0.2, 0.75 + 0.45 * n)
        mixTo(out, 0.55, 0.52, 0.48, pebble * (0.5 + 0.5 * stones.id))
        out.height = n * 0.6 + pebble * 0.4
    })
}

/** Grey rock: layered, cracked and lichened. */
function rock(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const n = tileFbm(seed, u, v, 4, 6)
        const strata = 0.5 + 0.5 * Math.sin((v * 6 + tileFbm(seed + 1, u, v, 3, 3) * 2) * 2 * Math.PI)
        tileCells(seed + 2, u, v, 3, CELLS)
        const broken = smoothstep(0.45, 0.6, tileFbm(seed + 4, u, v, 4, 3))
        const crack = smoothstep(0.04, 0.0, CELLS.f2 - CELLS.f1) * broken
        const lichen = smoothstep(0.62, 0.72, tileFbm(seed + 3, u, v, 8, 3))
        tone(out, 0.47, 0.45, 0.42, 0.65 + 0.5 * n + 0.1 * strata)
        mixTo(out, 0.42, 0.45, 0.3, lichen * 0.5)
        out.r *= 1 - crack * 0.6
        out.g *= 1 - crack * 0.6
        out.b *= 1 - crack * 0.6
        out.height = clamp01(n * 0.7 + strata * 0.2 - crack * 0.5 + 0.2)
    })
}

/** Sand with ripples left by the wind. */
function sand(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const warp = tileFbm(seed, u, v, 3, 3)
        const ripple = 0.5 + 0.5 * Math.sin((v * 14 + warp * 3) * 2 * Math.PI)
        const grain = tileNoise(seed + 1, u, v, 192)
        tone(out, 0.82, 0.72, 0.52, 0.85 + 0.1 * ripple + 0.1 * grain)
        out.height = ripple * 0.6 + grain * 0.2
    })
}

/** Snow: nearly white, a little blue in the hollows, with sparkles. */
function snow(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const n = tileFbm(seed, u, v, 4, 5)
        const sparkle = hashCell(seed, Math.floor(u * 256), Math.floor(v * 256), 1) > 0.985 ? 0.08 : 0
        tone(out, 0.9, 0.93, 0.98, 0.9 + 0.1 * n + sparkle)
        mixTo(out, 0.7, 0.78, 0.9, smoothstep(0.45, 0.3, n) * 0.4)
        out.height = n
    })
}

// BUILDINGS //

/**
 * Courses of cut stones of varying length, with recessed mortar.
 *
 * @param rows - How many courses across the tile.
 */
function masonry(
    canvas: Canvas, seed: number, rows: number, color: Rgb, mortar: Rgb,
): void {
    canvas.paint((u, v, out) => {
        const row = Math.floor(v * rows)
        const inRow = v * rows - row
        // Each course has its own run of stones: 2 to 4 across a tile, offset from the one under it.
        const stones = 2 + Math.floor(hashCell(seed, row, 0, 4) * 3)
        const shifted = u * stones + hashCell(seed, row, 1, 4)
        const column = Math.floor(shifted)
        const inStone = shifted - column
        const across = rows / stones * 2
        const edge = Math.min(inRow, 1 - inRow, inStone * across, (1 - inStone) * across)
        const joint = smoothstep(0.08, 0.02, edge)
        const stone = hashCell(seed, row, ((column % stones) + stones) % stones, 5)
        const n = tileFbm(seed + 1, u, v, 8, 5)
        const chips = smoothstep(0.7, 0.8, tileFbm(seed + 2, u, v, 16, 3))
        tone(out, color[0], color[1], color[2], 0.78 + 0.3 * stone + 0.25 * (n - 0.5))
        mixTo(out, mortar[0], mortar[1], mortar[2], joint)
        const grime = (1 - smoothstep(0, 0.35, edge)) * 0.15 + smoothstep(0.6, 0.8, n) * 0.12
        out.r *= 1 - grime
        out.g *= 1 - grime
        out.b *= 1 - grime
        out.height = clamp01((1 - joint) * (0.7 + 0.3 * n) - chips * 0.2)
    })
}

function ashlar(canvas: Canvas, seed: number): void {
    masonry(canvas, seed, 6, [0.72, 0.68, 0.6], [0.5, 0.48, 0.44])
}

function darkStone(canvas: Canvas, seed: number): void {
    masonry(canvas, seed, 8, [0.52, 0.5, 0.48], [0.36, 0.35, 0.33])
}

/** Lime plaster, uneven, stained at the foot, a little flaked. */
function plaster(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const n = tileFbm(seed, u, v, 3, 6)
        const flake = smoothstep(0.66, 0.7, tileFbm(seed + 1, u, v, 6, 4))
        tone(out, 0.88, 0.84, 0.74, 0.88 + 0.16 * n)
        mixTo(out, 0.62, 0.5, 0.4, flake * 0.8)
        mixTo(out, 0.6, 0.57, 0.5, smoothstep(0.55, 0.75, tileFbm(seed + 2, u, v, 2, 3)) * 0.3)
        out.height = 0.6 + 0.2 * n - flake * 0.3
    })
}

/** Rows of round clay tiles, overlapping downward. */
function roofTiles(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const rows = 8
        const row = Math.floor(v * rows)
        const inRow = v * rows - row
        const across = u * 6 + (row % 2) * 0.5
        const inTile = across - Math.floor(across)
        const round = Math.sin(inTile * Math.PI)
        const tile = hashCell(seed, row, Math.floor(across) % 6, 1)
        const n = tileFbm(seed + 1, u, v, 8, 4)
        const shade = 0.55 + 0.45 * round * (0.4 + 0.6 * inRow)
        tone(out, 0.66, 0.3, 0.2, shade * (0.85 + 0.3 * tile) * (0.9 + 0.2 * n))
        mixTo(out, 0.35, 0.36, 0.26, smoothstep(0.65, 0.8, n) * 0.4)
        out.height = clamp01(round * 0.6 + inRow * 0.4)
    })
}

/** Slate: thin dark plates in staggered rows. */
function slate(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const rows = 10
        const row = Math.floor(v * rows)
        const inRow = v * rows - row
        const across = u * 5 + hashCell(seed, row, 0, 1)
        const inPlate = across - Math.floor(across)
        const plate = hashCell(seed, row, Math.floor(across) % 5, 2)
        const gap = smoothstep(0.04, 0.0, Math.min(inPlate, 1 - inPlate))
        const n = tileFbm(seed + 1, u, v, 10, 3)
        tone(out, 0.3, 0.32, 0.36, (0.75 + 0.35 * plate) * (0.85 + 0.3 * n) * (0.7 + 0.3 * inRow))
        out.r *= 1 - gap * 0.6
        out.g *= 1 - gap * 0.6
        out.b *= 1 - gap * 0.6
        out.height = clamp01(inRow * 0.8 - gap * 0.5 + 0.1)
    })
}

/** Thatch: bundles of straw falling downward. */
function thatch(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const straw = tileNoise(seed, u, v, 96, 4)
        const strands = tileFbm(seed + 1, u, v, 64, 3, 0.5, 6)
        const bands = 0.5 + 0.5 * Math.sin(v * 7 * 2 * Math.PI)
        const old = tileFbm(seed + 2, u, v, 4, 4)
        tone(out, 0.66, 0.54, 0.3, 0.6 + 0.5 * strands + 0.1 * straw)
        mixTo(out, 0.36, 0.32, 0.22, smoothstep(0.5, 0.75, old) * 0.6)
        out.height = strands * 0.7 + bands * 0.3
    })
}

/** Planks of weathered wood, their grain along them. */
function planks(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const count = 5
        const board = Math.floor(u * count)
        const inBoard = u * count - board
        const grain = tileFbm(seed + board, u, v, 64, 3, 0.5, 4)
        const ring = 0.5 + 0.5 * Math.sin((grain * 6 + inBoard * 3) * 2 * Math.PI)
        const gap = smoothstep(0.05, 0.0, Math.min(inBoard, 1 - inBoard))
        const tint = hashCell(seed, board, 0, 3)
        tone(out, 0.5, 0.36, 0.22, (0.7 + 0.3 * tint) * (0.8 + 0.25 * ring))
        mixTo(out, 0.12, 0.09, 0.06, gap * 0.8)
        out.height = clamp01(0.7 + 0.2 * ring - gap * 0.7)
    })
}

/** Bark: deep furrows running up the trunk. */
function bark(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        const warp = tileFbm(seed, u, v, 4, 3)
        const furrow = tileFbm(seed + 2, u + warp * 0.1, v, 24, 4, 0.5, 4)
        const ridge = smoothstep(0.35, 0.65, furrow)
        tone(out, 0.36, 0.28, 0.21, 0.45 + 0.65 * ridge)
        mixTo(out, 0.34, 0.4, 0.26, smoothstep(0.7, 0.85, tileFbm(seed + 3, u, v, 6, 3)) * 0.5)
        out.height = ridge
    })
}

// FOLIAGE, CUT OUT BY ALPHA //

/** A spray of broad leaves, transparent around them. */
function leaves(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        tileCells(seed, u, v, 7, CELLS, 0.8)
        // A leaf around each point, its edge ragged by a fine noise.
        const ragged = tileNoise(seed + 1, u, v, 48)
        const inside = CELLS.f1 < 0.38 + 0.12 * ragged ? 1 : 0
        const vein = smoothstep(0.03, 0.0, Math.abs(CELLS.f2 - CELLS.f1 - 0.15))
        const hue = CELLS.id
        tone(out, 0.16 + 0.1 * hue, 0.28 + 0.1 * hue, 0.09, 0.7 + 0.35 * (1 - CELLS.f1))
        mixTo(out, 0.34, 0.4, 0.16, vein * 0.3)
        out.a = inside
        out.height = 1 - CELLS.f1
    })
}

/** Pine needles: short dark strokes in all directions. */
function needles(canvas: Canvas, seed: number): void {
    canvas.paint((u, v, out) => {
        tileCells(seed, u, v, 18, CELLS, 1)
        const strokes = tileFbm(seed + 1, u, v, 40, 2)
        const inside = CELLS.f1 < 0.5 && strokes > 0.35 ? 1 : 0
        tone(out, 0.1, 0.24, 0.12, 0.7 + 0.5 * strokes)
        out.a = inside
        out.height = strokes
    })
}

/** Blades of grass rising from the bottom of the tile, for cards standing on the ground. */
function grassBlades(canvas: Canvas, seed: number): void {
    const blades = Array.from({ length: 70 }, (_, i) => ({
        root: hashCell(seed, i, 0, 1),
        tall: 0.45 + 0.55 * hashCell(seed, i, 1, 1),
        lean: (hashCell(seed, i, 2, 1) - 0.5) * 0.25,
    }))
    canvas.paint((u, v, out) => {
        // v = 0 is the top of the card, 1 its foot on the ground.
        const height = 1 - v
        let blade = 0
        for(const { root, tall, lean } of blades){
            if(height >= tall) continue
            const x = root + lean * height * height
            const width = 0.016 * (1 - height / tall)
            const d = Math.abs(((u - x + 1.5) % 1) - 0.5)
            if(d < width) blade = Math.max(blade, 1 - height / tall)
        }
        tone(out, 0.27, 0.38, 0.15, 0.5 + 0.6 * height)
        mixTo(out, 0.5, 0.5, 0.28, height * height * 0.35)
        out.a = blade > 0 ? 1 : 0
        out.height = height
    })
}

/** Every material, in the order of the tiles of the atlas. */
export const MATERIALS: readonly SurfaceMaterial[] = [
    { id: "grass", metres: 4, shine: 0.05, cutout: false, paint: grass },
    { id: "dirt", metres: 4, shine: 0.05, cutout: false, paint: dirt },
    { id: "rock", metres: 8, shine: 0.15, cutout: false, paint: rock },
    { id: "sand", metres: 4, shine: 0.1, cutout: false, paint: sand },
    { id: "snow", metres: 6, shine: 0.4, cutout: false, paint: snow },
    { id: "ashlar", metres: 3, shine: 0.1, cutout: false, paint: ashlar },
    { id: "darkStone", metres: 3, shine: 0.1, cutout: false, paint: darkStone },
    { id: "plaster", metres: 3, shine: 0.05, cutout: false, paint: plaster },
    { id: "roofTiles", metres: 2.5, shine: 0.2, cutout: false, paint: roofTiles },
    { id: "slate", metres: 2.5, shine: 0.35, cutout: false, paint: slate },
    { id: "thatch", metres: 3, shine: 0.02, cutout: false, paint: thatch },
    { id: "planks", metres: 2, shine: 0.1, cutout: false, paint: planks },
    { id: "bark", metres: 1.5, shine: 0.05, cutout: false, paint: bark },
    { id: "leaves", metres: 1.6, shine: 0.25, cutout: true, paint: leaves },
    { id: "needles", metres: 1.6, shine: 0.15, cutout: true, paint: needles },
    { id: "grassBlades", metres: 1, shine: 0.1, cutout: true, paint: grassBlades },
]

/** The index of a material in the atlas, by its name. */
export function surfaceOf(id: string): number {
    const index = MATERIALS.findIndex(material => material.id === id)
    if(index < 0) throw new Error(`No material is named ${id}.`)
    return index
}
