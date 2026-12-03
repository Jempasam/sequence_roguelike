import { hashCell } from "../../../../engine/math"
import { BLEND } from "../structures/Structure"
import type { Structure } from "../structures/Structure"
import type { Biome } from "../world/ChunkTerrain"

/** The size of the cell a town stands in, at most one a cell: the cell of L2, which it never leaves. */
export const TOWN_CELL = 256

/** The smallest and largest radius of the flat ground of a town, in metres. */
export const TOWN_MIN_RADIUS = 50
export const TOWN_MAX_RADIUS = 80

/** The most houses a town holds. */
export const TOWN_MAX_HOUSES = 40

/** How many houses a town holds on average: what a level declares for each town it holds. */
export const TOWN_MEAN_HOUSES = 24

/** The width of a street, from side to side, and the room kept between a house and the next. */
const STREET = 5
const GAP = 1.5

/** The free ground in the middle of a town: its square. */
const SQUARE = 11

/** The height of the rampart, and how far within the flat ground it stands. */
export const WALL_HEIGHT = 7
const WALL_INSET = 3

/** How many spots are tried for the middle of a town in its cell. */
const CANDIDATES = 4

/** A point of the ground. */
export interface Point {
    readonly x: number
    readonly y: number
}

/** The ground a town is laid on, before any building flattened it. */
export interface TownGround {
    /** The height of the ground before the buildings, in metres. */
    natural(x: number, y: number): number
    biome(x: number, y: number, height: number): Biome

    /** The tower or castle whose ground may reach a point, if any. */
    structureNear(x: number, y: number): Structure | null
}

/** A house of a town, its front (its door) toward its `yaw`: 0 looks toward -y, a quarter turn toward +x. */
export interface House {
    readonly id: string
    readonly x: number
    readonly y: number
    readonly z: number
    readonly yaw: number

    /** Its size along its front, and from its front to its back, in metres. */
    readonly width: number
    readonly depth: number
    readonly floors: number

    /** A number from 0 to 1 that varies its walls and roof. */
    readonly variant: number
}

/** A straight piece of the rampart of a town, from one tower to the next. */
export interface WallSegment {
    readonly id: string
    readonly x0: number
    readonly y0: number
    readonly x1: number
    readonly y1: number
    readonly z: number
    readonly height: number

    /** Does a gate open in its middle? */
    readonly gate: boolean
}

/** A town as its cell of L2 lays it out: light data, no shape. */
export interface TownPlan {
    readonly id: string
    readonly x: number
    readonly y: number
    readonly z: number
    readonly radius: number

    /** The corners of the rampart, around the middle; a tower stands on each. */
    readonly outline: readonly Point[]

    /** The streets, from the square to each gate. */
    readonly streets: readonly (readonly [Point, Point])[]
    readonly houses: readonly House[]
    readonly walls: readonly WallSegment[]
}

/**
 * How much a spot of the ground suits a town, from 0 to 1: low dry land, of meadow or hills.
 *
 * @remarks
 * One height only: the horizon reads the towns of thousands of cells. How even the ground is, the cell of
 * L2 checks when it lays its town out.
 */
export function habitability(ground: Pick<TownGround, "natural" | "biome">, x: number, y: number): number {
    const height = ground.natural(x, y)
    if(height < 2 || height > 40) return 0
    return BIOMES[ground.biome(x, y, height)] ?? 0
}

const BIOMES: Readonly<Partial<Record<Biome, number>>> = { meadow: 1, hills: 0.8, forest: 0.5, beach: 0.3 }

/**
 * Lay out the town of a cell of L2, the same each time from the seed, or none where its ground does not
 * allow one: the first of a few spots of the cell whose ground is dry, low and even enough.
 *
 * @remarks
 * Its flat ground stays within its cell, so a town is all of one cell of L2. The rampart follows an uneven
 * ring of corners, gates on a few of its sides; a street runs from the square in the middle to each gate,
 * and houses line both sides of the streets, their doors toward them, until the town holds `houses`.
 */
export function planTown(
    seed: number, cx: number, cy: number, ground: TownGround, houses: number,
): TownPlan | null {
    const id = `town:${cx}:${cy}`
    const share = Math.min(1, houses / TOWN_MAX_HOUSES)
    const radius = TOWN_MIN_RADIUS + (TOWN_MAX_RADIUS - TOWN_MIN_RADIUS) * share
    const room = Math.max(0, TOWN_CELL / 2 - radius - BLEND - 2)
    for(let k = 0; k < CANDIDATES; k++){
        const x = (cx + 0.5) * TOWN_CELL + (hashCell(seed + 71, cx, cy, 2 * k) * 2 - 1) * room
        const y = (cy + 0.5) * TOWN_CELL + (hashCell(seed + 71, cx, cy, 2 * k + 1) * 2 - 1) * room
        const z = groundOf(ground, x, y, radius)
        if(z === null || nearStructure(ground, x, y, radius)) continue
        return layOut(seed, id, x, y, z, radius, Math.min(TOWN_MAX_HOUSES, houses))
    }
    return null
}

/** The height of the flat ground of a town: the mean of its footprint, or none if not dry and even. */
function groundOf(ground: TownGround, x: number, y: number, radius: number): number | null {
    let sum = 0
    let low = Infinity
    let high = -Infinity
    for(let k = 0; k < 9; k++){
        const angle = k / 8 * 2 * Math.PI
        const r = k === 8 ? 0 : radius
        const h = ground.natural(x + Math.cos(angle) * r, y + Math.sin(angle) * r)
        sum += h
        low = Math.min(low, h)
        high = Math.max(high, h)
    }
    const z = sum / 9
    return low < 2 || z > 45 || high - low > 14 ? null : z
}

/** Would a town there meet the ground of a tower or a castle? */
function nearStructure(ground: TownGround, x: number, y: number, radius: number): boolean {
    for(const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]){
        const structure = ground.structureNear(x + dx! * TOWN_CELL, y + dy! * TOWN_CELL)
        if(!structure) continue
        const reach = radius + structure.radius + 2 * BLEND
        if(Math.hypot(structure.x - x, structure.y - y) < reach) return true
    }
    return false
}

function layOut(
    seed: number, id: string, x: number, y: number, z: number, radius: number, wanted: number,
): TownPlan {
    const h = (n: number, k: number): number => hashCell(seed + 73, Math.round(x), Math.round(y), n * 64 + k)
    // THE RAMPART //
    const corners = 8 + Math.floor(h(0, 0) * 5)
    const turn = h(0, 1) * 2 * Math.PI
    const outline: Point[] = []
    for(let k = 0; k < corners; k++){
        const angle = turn + k / corners * 2 * Math.PI
        const r = (radius - WALL_INSET) * (0.86 + 0.14 * h(1, k))
        outline.push({ x: x + Math.cos(angle) * r, y: y + Math.sin(angle) * r })
    }
    const gates = 2 + Math.floor(h(0, 2) * 3)
    const gated = new Set<number>()
    for(let g = 0; g < gates; g++) gated.add(Math.floor((g + h(0, 3)) / gates * corners) % corners)
    const walls = outline.map((a, k): WallSegment => {
        const b = outline[(k + 1) % corners]!
        return {
            id: `${id}:wall:${k}`, x0: a.x, y0: a.y, x1: b.x, y1: b.y, z, height: WALL_HEIGHT, gate: gated.has(k),
        }
    })
    // THE STREETS //
    const streets = walls.filter(wall => wall.gate).map((wall): readonly [Point, Point] => [
        { x, y },
        { x: (wall.x0 + wall.x1) / 2, y: (wall.y0 + wall.y1) / 2 },
    ])
    // THE HOUSES //
    const houses: House[] = []
    let n = 0
    for(let pass = 0; pass < 2 && houses.length < wanted; pass++){
        for(const [from, to] of streets){
            const length = Math.hypot(to.x - from.x, to.y - from.y)
            const dx = (to.x - from.x) / length
            const dy = (to.y - from.y) / length
            for(const side of [-1, 1]){
                let along = SQUARE + h(2, n) * 2
                while(along < length - 4 && houses.length < wanted){
                    n++
                    const width = 6 + Math.floor(h(3, n) * 3) * 2
                    const depth = 5 + Math.floor(h(4, n) * 3)
                    const off = STREET / 2 + GAP + depth / 2 + pass * (depth + GAP + 4)
                    const at = along + width / 2
                    const house: House = {
                        id: `${id}:house:${n}`,
                        x: from.x + dx * at - dy * side * off,
                        y: from.y + dy * at + dx * side * off,
                        z,
                        // The front looks back toward the street: against the side it stands on.
                        yaw: Math.atan2(dy * side, dx * side),
                        width,
                        depth,
                        floors: h(5, n) < 0.3 ? 2 : 1,
                        variant: h(6, n),
                    }
                    along += width + GAP
                    if(fits(house, outline, x, y, streets, houses)) houses.push(house)
                }
            }
        }
    }
    return { id, x, y, z, radius, outline, streets, houses, walls }
}

/** The corners of the footprint of a house. */
export function cornersOf(house: House): Point[] {
    const fx = Math.sin(house.yaw)
    const fy = -Math.cos(house.yaw)
    const w = house.width / 2
    const d = house.depth / 2
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => ({
        x: house.x + s! * w * -fy + t! * d * fx,
        y: house.y + s! * w * fx + t! * d * fy,
    }))
}

/** Is a house within the rampart, off the streets and the square, and clear of the houses laid before? */
function fits(
    house: House, outline: readonly Point[], x: number, y: number,
    streets: readonly (readonly [Point, Point])[], houses: readonly House[],
): boolean {
    const corners = cornersOf(house)
    for(const corner of corners){
        if(!inside(outline, corner, x, y, 2.5)) return false
        if(Math.hypot(corner.x - x, corner.y - y) < SQUARE) return false
        for(const [a, b] of streets) if(toSegment(corner, a, b) < STREET / 2) return false
    }
    if(Math.hypot(house.x - x, house.y - y) < SQUARE) return false
    const reach = Math.hypot(house.width, house.depth) / 2
    for(const other of houses){
        const otherReach = Math.hypot(other.width, other.depth) / 2
        if(Math.hypot(other.x - house.x, other.y - house.y) < (reach + otherReach) * 0.8 + GAP) return false
    }
    return true
}

/** Is a point within a ring of corners around its middle, by a margin? */
function inside(outline: readonly Point[], point: Point, x: number, y: number, margin: number): boolean {
    for(let k = 0; k < outline.length; k++){
        const a = outline[k]!
        const b = outline[(k + 1) % outline.length]!
        // The middle and the point on the same side of the side, the point by the margin at least.
        const nx = b.y - a.y
        const ny = a.x - b.x
        const length = Math.hypot(nx, ny)
        const middle = ((x - a.x) * nx + (y - a.y) * ny) / length
        const at = ((point.x - a.x) * nx + (point.y - a.y) * ny) / length
        if(Math.sign(at) !== Math.sign(middle) || Math.abs(at) < margin) return false
    }
    return true
}

/** The distance from a point to a segment. */
export function toSegment(point: Point, a: Point, b: Point): number {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy)))
    return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy)
}
