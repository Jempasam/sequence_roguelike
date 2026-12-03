import { isSlantedLoop, rhombusOf } from "./arenaExact"
import type { Vector2 } from "../../sim/base/Vector2"
import type { ArenaShape } from "../../sim/arena/ArenaShape"

/** How the grid of an arena is fitted to the sides of its shape. */
export interface Fitting {
    /** Do the boxes of round or slanted obstacles and the slanted sharp corners ask for lines too? */
    readonly asked: boolean

    /** A line only asked for is dropped closer than this to another, in meters. */
    readonly room: number
}

export const FITTING: Fitting = { asked: true, room: 0.4 }

/** A side this short, in meters, lays no line. */
const LEAST_SIDE = 0.2

/** How sharp a turn makes a corner that asks for lines: 30 degrees. */
const SHARP_COSINE = Math.cos(Math.PI / 6) + 1e-9

/** What rounding may leave between two positions that are the same, in meters. */
const SAME = 1e-9

/**
 * Where the lines of a grid stand along an axis, in meters: a line on each straight side of the shape, equal
 * parts of about a meter between two of them, a meter each past the ends.
 */
export class Ruler {


    /**
     * @param sides - Where the straight sides of the shape lie along the axis: a line each.
     * @param asked - Lines only asked for, each dropped when too close to another.
     * @param room - How close that is.
     */
    constructor(sides: readonly number[], asked: readonly number[], room: number){
        const lines: number[] = []
        for(const at of [...sides].sort((one, other) => one - other)){
            if(lines.length === 0 || at - lines[lines.length - 1] > SAME) lines.push(at)
        }
        for(const at of [...asked].sort((one, other) => one - other)){
            if(!lines.some(line => Math.abs(line - at) < Math.max(room, SAME))) lines.push(at)
        }
        lines.sort((one, other) => one - other)
        lines.forEach((line, index) => {
            this.#knots.push(line)
            const next = lines[index + 1]
            if(next === undefined) return
            const parts = Math.max(1, Math.round(next - line))
            for(let part = 1; part < parts; part++) this.#knots.push(line + (next - line) * part / parts)
        })
        this.#first = lines.length === 0 ? 0 : Math.round(lines[0])
    }


    /** Does another ruler lay the same lines at the same places? */
    public matches(other: Ruler): boolean {
        return this.#first === other.#first && this.#knots.length === other.#knots.length
            && this.#knots.every((knot, index) => knot === other.#knots[index])
    }

    /**
     * Halve the widest cells between two of its lines until so many lie between them, among equals the
     * closest to the first.
     */
    public part(from: number, to: number, cells: number): void {
        const knots = this.#knots
        const [low, high] = [Math.min(from, to), Math.max(from, to)]
        for(;;){
            const inside = knots.map((_, index) => index).filter(index => {
                return knots[index] >= low - SAME && knots[index + 1] <= high + SAME
            })
            if(inside.length >= cells || inside.length === 0) return
            const size = (index: number): number => knots[index + 1] - knots[index]
            if(from > to) inside.reverse()
            const widest = inside.reduce((best, index) => size(index) > size(best) + SAME ? index : best)
            knots.splice(widest + 1, 0, (knots[widest] + knots[widest + 1]) / 2)
        }
    }

    /** How many cells lie between two of its lines. */
    public cellsBetween(from: number, to: number): number {
        return Math.round(this.toGrid(to) - this.toGrid(from))
    }

    /** The place in the grid of a position in meters. */
    public toGrid(at: number): number {
        const knots = this.#knots
        if(knots.length === 0) return at
        const end = knots.length - 1
        if(at < knots[0]) return this.#first + at - knots[0]
        if(at >= knots[end]) return this.#first + end + at - knots[end]
        let index = 0
        while(knots[index + 1] <= at) index++
        return this.#first + index + (at - knots[index]) / (knots[index + 1] - knots[index])
    }

    /** The position in meters of a place in the grid. */
    public toMeters(place: number): number {
        const knots = this.#knots
        if(knots.length === 0) return place
        const end = knots.length - 1
        const along = place - this.#first
        if(along <= 0) return knots[0] + along
        if(along >= end) return knots[end] + along - end
        const index = Math.floor(along)
        return knots[index] + (knots[index + 1] - knots[index]) * (along - index)
    }


    /** The position of each line, one a place of the grid. */
    readonly #knots: number[] = []

    /** The place in the grid of the first line. */
    readonly #first: number
}

/** The two rulers of an arena, along its x and its y. */
export interface Rulers {
    readonly x: Ruler
    readonly y: Ruler
}

/** The lines a shape wants along each axis: those of its straight sides, and those it only asks for. */
export interface Marks {
    readonly sides: { x: number[], y: number[] }
    readonly asked: { x: number[], y: number[] }
}

export function marksOf(loops: ArenaShape["loops"], diagonals = false): Marks {
    const sides = { x: [] as number[], y: [] as number[] }
    const asked = { x: [] as number[], y: [] as number[] }
    const ask = (...points: Vector2[]): void => {
        asked.x.push(...points.map(point => point.x))
        asked.y.push(...points.map(point => point.y))
    }
    loops.forEach((loop, index) => {
        // THE CORNERS OF A LOOP THE GRID MAY TAKE AS IT IS ALL GET THEIR LINES //
        if(diagonals && isSlantedLoop(loop)){
            sides.x.push(...loop.map(point => point.x))
            sides.y.push(...loop.map(point => point.y))
        }
        // A RHOMBUS AMID THE FLOOR GETS LINES ON ITS TIPS AND ITS MIDDLE //
        const rhombus = diagonals && index > 0 ? rhombusOf(loop) : null
        if(rhombus){
            sides.x.push(rhombus.left, rhombus.middle.x, rhombus.right)
            sides.y.push(rhombus.top, rhombus.middle.y, rhombus.bottom)
        }
        let straight = true
        loop.forEach((from, place) => {
            const to = loop[(place + 1) % loop.length]
            const before = loop[(place + loop.length - 1) % loop.length]
            const upright = Math.abs(to.x - from.x) <= SAME
            const level = Math.abs(to.y - from.y) <= SAME
            const long = from.distance(to) >= LEAST_SIDE
            if(upright && long) sides.x.push(from.x)
            if(level && long) sides.y.push(from.y)
            if(!upright && !level) straight = false
            // A SHARP CORNER BY A SLANTED SIDE ASKS FOR ITS LINES //
            const bent = Math.abs(from.x - before.x) > SAME && Math.abs(from.y - before.y) > SAME
            const into = from.minus(before).normalized
            const out = to.minus(from).normalized
            if(((!upright && !level) || bent) && into && out && into.dot(out) <= SHARP_COSINE) ask(from)
        })
        // A ROUND OR SLANTED OBSTACLE ASKS FOR THE SIDES OF ITS BOX //
        if(index === 0 || straight) return
        const xs = loop.map(point => point.x)
        const ys = loop.map(point => point.y)
        asked.x.push(Math.min(...xs), Math.max(...xs))
        asked.y.push(Math.min(...ys), Math.max(...ys))
    })
    const ordered = (all: number[]): number[] => [...new Set(all)].sort((one, other) => one - other)
    return { sides, asked: { x: ordered(asked.x), y: ordered(asked.y) } }
}

/** Give each rhombus amid the floor as many cells across as down from its middle to its tips. */
export function balanceRhombi({ x, y }: Rulers, loops: ArenaShape["loops"]): void {
    for(const loop of loops.slice(1)){
        const rhombus = rhombusOf(loop)
        if(!rhombus) continue
        const { left, right, top, bottom, middle } = rhombus
        const cells = Math.max(
            x.cellsBetween(left, middle.x), x.cellsBetween(middle.x, right),
            y.cellsBetween(top, middle.y), y.cellsBetween(middle.y, bottom),
        )
        x.part(left, middle.x, cells)
        x.part(right, middle.x, cells)
        y.part(top, middle.y, cells)
        y.part(bottom, middle.y, cells)
    }
}

/** The lines the sharp corners of loops ask for. */
export function sharpMarks(loops: ArenaShape["loops"]): Marks["asked"] {
    const corners = loops.flatMap(loop => loop.filter((at, index) => {
        const into = at.minus(loop[(index + loop.length - 1) % loop.length]).normalized
        const out = loop[(index + 1) % loop.length].minus(at).normalized
        return !!into && !!out && into.dot(out) <= SHARP_COSINE
    }))
    return { x: corners.map(corner => corner.x), y: corners.map(corner => corner.y) }
}

/** The two rulers of an arena with these lines, each asked one dropped when too close to another. */
export function rulersOf(sides: Marks["sides"], asked: Marks["asked"], room: number): Rulers {
    return { x: new Ruler(sides.x, asked.x, room), y: new Ruler(sides.y, asked.y, room) }
}
