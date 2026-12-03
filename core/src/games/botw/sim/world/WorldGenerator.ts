import { hashCell } from "../../../../engine/math"
import { TownSource } from "../town/TownSource"
import { BLEND, STRUCTURE_CELL, STRUCTURE_MARGIN, STRUCTURE_RADIUS, structureParts } from "../structures/Structure"
import type { Structure, StructureKind } from "../structures/Structure"
import { CHUNK_CELLS, ChunkTerrain } from "./ChunkTerrain"
import type { Biome } from "./ChunkTerrain"

/** The level of the sea, in metres: the ground under it is water. */
export const SEA_LEVEL = 0

/** The height above which the sand of the shore gives way to the plains. */
const BEACH_TOP = 1.4

/** The heights of the mountains: bare rock above the first, snow above the second. */
const ROCK_LINE = 130
const SNOW_LINE = 260

/** The height of the land from which it is hills, before the rock of the mountains. */
const HILL_LINE = 32

/** The height of the floor of a valley carved for a river or a lake, and of the bottom of their water. */
const VALLEY_FLOOR = 1.2
const WATER_BED = -3

/** The heights of the land over which the rivers and lakes fade out: they stay in the low country. */
const LOWLAND_TOP = 28
const HIGHLAND = 70

/** A place on the ground. */
export interface Spot {
    x: number
    y: number
}

/**
 * The world, which a seed makes entirely: the height of the ground and its biome at any point, the same
 * each time, with nothing stored.
 *
 * @remarks
 * Continents of several kilometres lift the land out of seas a hundred metres deep, hills roll over it,
 * where a mask allows the land is cut into steps of cliffs, and where another allows, ridged peaks rise up
 * to some {@link MOUNTAIN_HEIGHT} metres. Temperature and moisture, two slow noises, choose between meadow,
 * forest and desert on the low ground. Height is in metres, `z` of the world.
 */
export class WorldGenerator {

    /** The number that makes this world. */
    public readonly seed: number

    /** The towns of the world, at every level of the simulation. */
    public readonly towns: TownSource

    constructor(seed: number){
        this.seed = seed | 0
        this.towns = new TownSource(this.seed, {
            natural: (x, y) => this.natural(x, y),
            biome: (x, y, height) => this.biome(x, y, height),
            structureNear: (x, y) => this.structureNear(x, y),
        })
    }


    /**
     * The height of the ground at a point, in metres.
     *
     * @remarks
     * The land first: continents, hills where a slow mask lets them roll, and chains of mountains where
     * another lets the ridges rise. Then the water, in the low country: rivers along the lines where a warped
     * noise crosses zero, so they never break, and lakes where a third noise is high. Each digs a wide valley
     * down to {@link VALLEY_FLOOR}, then a bed under the sea level, so its water is the sea's own.
     */
    public height(x: number, y: number): number {
        const natural = this.natural(x, y)
        const flat = this.structureNear(x, y) ?? this.towns.townNear(x, y)
        if(!flat) return natural
        const distance = Math.hypot(x - flat.x, y - flat.y)
        const share = 1 - smoothstep(flat.radius, flat.radius + BLEND, distance)
        return natural + (flat.z - natural) * share
    }

    /**
     * The building whose ground may reach a point, if any: the one of its cell on the grid of the buildings.
     */
    public structureNear(x: number, y: number): Structure | null {
        return this.structureOf(Math.floor(x / STRUCTURE_CELL), Math.floor(y / STRUCTURE_CELL))
    }

    /**
     * The building of a cell of the grid of the buildings, if it has one: the same each time from the seed.
     *
     * @remarks
     * About half the cells try one, at a hashed spot away from the edges. A spot in the water, in the
     * mountains or too steep keeps none. A castle needs lower, gentler land than a tower.
     */
    public structureOf(gx: number, gy: number): Structure | null {
        const key = gx * 1048576 + gy
        const known = this.#structures.get(key)
        if(known !== undefined) return known
        const structure = this.#placeStructure(gx, gy, `${gx}:${gy}`)
        this.#structures.set(key, structure)
        return structure
    }

    /** The buildings whose cells meet a square around a point. */
    public structuresAround(x: number, y: number, reach: number): Structure[] {
        const found: Structure[] = []
        const low = (v: number): number => Math.floor((v - reach) / STRUCTURE_CELL)
        const high = (v: number): number => Math.floor((v + reach) / STRUCTURE_CELL)
        for(let gy = low(y); gy <= high(y); gy++){
            for(let gx = low(x); gx <= high(x); gx++){
                const structure = this.structureOf(gx, gy)
                if(structure) found.push(structure)
            }
        }
        return found
    }

    /** Is a point on the flat ground of a building, where nothing else grows? */
    public inStructure(x: number, y: number): boolean {
        const flat = this.structureNear(x, y) ?? this.towns.townNear(x, y)
        return flat !== null && Math.hypot(x - flat.x, y - flat.y) < flat.radius + 4
    }

    #placeStructure(gx: number, gy: number, id: string): Structure | null {
        const seed = this.seed
        if(hashCell(seed + 31, gx, gy, 0) > 0.55) return null
        const room = STRUCTURE_CELL - 2 * STRUCTURE_MARGIN
        const x = gx * STRUCTURE_CELL + STRUCTURE_MARGIN + hashCell(seed + 31, gx, gy, 1) * room
        const y = gy * STRUCTURE_CELL + STRUCTURE_MARGIN + hashCell(seed + 31, gx, gy, 2) * room
        const roll = hashCell(seed + 31, gx, gy, 3)
        if(roll >= 0.6) return null
        const kind: StructureKind = roll < 0.35 ? "tower" : "castle"
        const variant = hashCell(seed + 31, gx, gy, 4)
        const radius = STRUCTURE_RADIUS[kind]
        // The ground it stands on: the mean of its footprint, which must all be dry and not too uneven.
        let sum = 0
        let low = Infinity
        let high = -Infinity
        for(let k = 0; k < 9; k++){
            const angle = k / 8 * 2 * Math.PI
            const r = k === 8 ? 0 : radius
            const h = this.natural(x + Math.cos(angle) * r, y + Math.sin(angle) * r)
            sum += h
            low = Math.min(low, h)
            high = Math.max(high, h)
        }
        const z = sum / 9
        const broad = kind !== "tower"
        const highest = broad ? 45 : ROCK_LINE
        if(low < 2 || z > highest || high - low > (broad ? 14 : 10)) return null
        return { id, kind, x, y, z, radius, variant, parts: structureParts(kind, x, y, z, variant) }
    }

    /** The height of the ground before the buildings and the towns flattened it. */
    public natural(x: number, y: number): number {
        const land = this.land(x, y)
        const { valley, bed } = this.#water(x, y, land)
        const floor = land + (Math.min(land, VALLEY_FLOOR) - land) * valley
        return floor + (Math.min(floor, WATER_BED) - floor) * bed
    }

    /** The buildings of the cells looked at so far, by cell: `gx × 2²⁰ + gy`. */
    readonly #structures = new Map<number, Structure | null>()

    /** The height of the land before the rivers and lakes dug it, in metres. */
    public land(x: number, y: number): number {
        const seed = this.seed
        // THE CONTINENTS AND THE SEAS //
        const continent = fractal(seed, x / 3200, y / 3200, 4) + 0.2
        const coast = smoothstep(-0.12, 0.12, continent)
        const base = continent < 0 ? continent * 160 : continent * 50
        const rolling = smoothstep(-0.2, 0.4, fractal(seed + 212, x / 700, y / 700, 2))
        const hills = fractal(seed + 202, x / 160, y / 160, 4) * (4 + 14 * rolling)
        let land = base + 6 + hills * coast + fractal(seed + 404, x / 12, y / 12, 2) * 0.6
        const hilly = smoothstep(-0.15, 0.35, fractal(seed + 232, x / 2000, y / 2000, 2)) * coast
        // THE HILLS //
        if(hilly > 0){
            land += hilly * Math.max(0, fractal(seed + 242, x / 520, y / 520, 4) + 0.2) * HILL_HEIGHT
        }
        // THE CLIFFS //
        const cliffy = smoothstep(0.2, 0.45, fractal(seed + 111, x / 600, y / 600, 2)) * coast
        if(cliffy > 0 && land > 4) land += (terrace(land, CLIFF_STEP) - land) * cliffy
        // THE MOUNTAINS //
        const massif = smoothstep(0.05, 0.45, fractal(seed + 101, x / 1500, y / 1500, 2)) * coast
        if(massif > 0) land += massif * massif * peaks(seed + 303, x, y) * MOUNTAIN_HEIGHT
        return land
    }

    /**
     * How much a river or a lake holds a point: 1 at the middle of its bed, 0 away from it.
     */
    public water(x: number, y: number): number {
        return this.#water(x, y, this.land(x, y)).bed
    }

    /**
     * The level of the water over a point, or `null` where the ground is dry. The sea, the rivers and the
     * lakes all have the same level, {@link SEA_LEVEL}.
     */
    public waterLevel(x: number, y: number, height: number = this.height(x, y)): number | null {
        return height < SEA_LEVEL ? SEA_LEVEL : null
    }

    /** How warm a point is, from -1 (cold) to 1 (hot). */
    public temperature(x: number, y: number): number {
        return fractal(this.seed + 505, x / 700, y / 700, 2)
    }

    /** How wet a point is, from -1 (dry) to 1 (humid). */
    public moisture(x: number, y: number): number {
        return fractal(this.seed + 606, x / 500, y / 500, 2)
    }

    /**
     * The biome of a point.
     *
     * @param height - The height of the ground there, which the caller usually has already.
     */
    public biome(x: number, y: number, height: number = this.height(x, y)): Biome {
        if(height < SEA_LEVEL) return "water"
        if(height < BEACH_TOP) return "beach"
        if(height > SNOW_LINE) return "snow"
        if(height > ROCK_LINE) return "rock"
        if(this.temperature(x, y) > 0.3 && this.moisture(x, y) < -0.05) return "desert"
        if(height > HILL_LINE) return "hills"
        return this.moisture(x, y) > 0.1 ? "forest" : "meadow"
    }

    /** How deep the valleys and beds of the rivers and lakes go at a point, each from 0 to 1. */
    #water(x: number, y: number, land: number): { valley: number, bed: number } {
        const seed = this.seed
        const lowland = 1 - smoothstep(LOWLAND_TOP, HIGHLAND, land)
        if(lowland <= 0) return NO_WATER
        const wx = x + fractal(seed + 717, x / 400, y / 400, 2) * 180
        const wy = y + fractal(seed + 727, x / 400, y / 400, 2) * 180
        const river = Math.abs(fractal(seed + 707, wx / 1300, wy / 1300, 3))
        const lake = fractal(seed + 808, x / 650, y / 650, 2)
        const valley = Math.max(1 - smoothstep(0.02, 0.12, river), smoothstep(0.22, 0.4, lake))
        const bed = Math.max(1 - smoothstep(0.004, 0.025, river), smoothstep(0.4, 0.48, lake))
        return { valley: valley * lowland, bed: bed * lowland }
    }

    /** How steep the ground is at a point: the rise over a metre, along its steepest direction. */
    public slope(x: number, y: number): number {
        const dx = this.height(x + 0.5, y) - this.height(x - 0.5, y)
        const dy = this.height(x, y + 0.5) - this.height(x, y - 0.5)
        return Math.hypot(dx, dy)
    }

    /**
     * The first dry, gentle place found going outward from the origin, where a traveler can start.
     *
     * @throws {@link Error} When the world has none within two kilometres.
     */
    public spawnPoint(): Spot {
        for(let radius = 0; radius <= 2048; radius += 16){
            const steps = Math.max(1, Math.round(radius / 8))
            for(let i = 0; i < steps; i++){
                const angle = 2 * Math.PI * i / steps
                const x = Math.cos(angle) * radius
                const y = Math.sin(angle) * radius
                const height = this.height(x, y)
                if(height <= 2 || height >= 25 || this.inStructure(x, y)) continue
                if(this.slope(x, y) < 0.25) return { x, y }
            }
        }
        throw new Error(`The world of seed ${this.seed} has no place to start from within 2 km.`)
    }

    /** Generate the ground of a chunk. */
    public chunk(cx: number, cy: number): ChunkTerrain {
        const terrain = new ChunkTerrain(cx, cy)
        const ox = terrain.originX
        const oy = terrain.originY
        for(let j = -1; j <= CHUNK_CELLS + 1; j++){
            for(let i = -1; i <= CHUNK_CELLS + 1; i++) terrain.setHeight(i, j, this.height(ox + i, oy + j))
        }
        for(let j = 0; j <= CHUNK_CELLS; j++){
            for(let i = 0; i <= CHUNK_CELLS; i++){
                terrain.setBiome(i, j, this.biome(ox + i, oy + j, terrain.sample(i, j)))
            }
        }
        return terrain
    }
}

/** The height of the highest peaks above the land around them, in metres. */
const MOUNTAIN_HEIGHT = 620

/** The height of the tallest hills, in metres. */
const HILL_HEIGHT = 90

/** The height of a step of the cliffs, in metres. */
const CLIFF_STEP = 14

/**
 * Ridged noise sharpened into peaks, from 0 to 1: each octave folded at zero into a crest, and weighted by
 * the ones above it, so the slopes are rough near the crests and smooth in the valleys.
 */
function peaks(seed: number, x: number, y: number): number {
    let sum = 0
    let total = 0
    let weight = 1
    let strength = 1
    let frequency = 1 / 900
    for(let octave = 0; octave < 5; octave++){
        const crest = 1 - Math.abs(value2(seed + octave * 7919, x * frequency, y * frequency))
        const sharp = crest * crest * weight
        sum += sharp * strength
        total += strength
        weight = Math.min(1, sharp * 1.6)
        strength *= 0.5
        frequency *= 2.1
    }
    const ridge = sum / total
    return ridge * ridge * 1.4
}

/** A height cut into flat steps joined by steep cliffs. */
function terrace(height: number, step: number): number {
    const k = Math.floor(height / step)
    const t = height / step - k
    return (k + smoothstep(0.7, 0.92, t)) * step
}

/** A point no river nor lake holds. */
const NO_WATER = { valley: 0, bed: 0 }

/**
 * Smooth value noise in two dimensions, from -1 to 1: a hash at each whole point, blended between.
 */
function value2(seed: number, x: number, y: number): number {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = smooth(x - ix)
    const fy = smooth(y - iy)
    const top = lerp(hashCell(seed, ix, iy, 0), hashCell(seed, ix + 1, iy, 0), fx)
    const bottom = lerp(hashCell(seed, ix, iy + 1, 0), hashCell(seed, ix + 1, iy + 1, 0), fx)
    return lerp(top, bottom, fy) * 2 - 1
}

/** The sum of `octaves` noises, each twice as fine and half as strong, scaled to stay within -1 to 1. */
function fractal(seed: number, x: number, y: number, octaves: number): number {
    let sum = 0
    let strength = 1
    let total = 0
    let frequency = 1
    for(let octave = 0; octave < octaves; octave++){
        sum += value2(seed + octave * 7919, x * frequency, y * frequency) * strength
        total += strength
        strength *= 0.5
        frequency *= 2
    }
    return sum / total
}

function smooth(t: number): number {
    return t * t * (3 - 2 * t)
}

function smoothstep(low: number, high: number, value: number): number {
    return smooth(Math.min(1, Math.max(0, (value - low) / (high - low))))
}

function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t
}
