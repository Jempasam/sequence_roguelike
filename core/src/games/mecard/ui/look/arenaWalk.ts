import type { Exact } from "./arenaExact"
import { Vector2 } from "../../sim/base/Vector2"

/** How sharp a turn of the outline of an arena makes a corner a grid point is held on: 30 degrees. */
const SHARP_COSINE = Math.cos(Math.PI / 6) + 1e-9

/** A portion shorter than this, between two that take the same side, only bends them. */
const JOG = 0.75

/** How much of each of two portions turning back at a point the portion linking them takes. */
const LINK = 0.35

/** How far off its axis a side still lies on a line of the grid, as a share of its length. */
const SLANT = 0.02

/** The shortest side lying on a line of the grid that holds a portion on it. */
const HOLDING_LENGTH = 0.2

/** How much two portions must face each other to be kept a cell apart. */
const FACING = 0.1

/** How far a portion lying on no line is drawn from the mean of its points toward the farthest one out. */
const OUTWARD_PULL = 0.25

/** The way out of the outline a portion of each side lies, across its line. */
const OUTWARD = [-1, 1, 1, -1] as const

/**
 * A side of the picture of an arena, by the way a walk of the grid goes along it, the floor on its right:
 * 0 the top one, walked to the right, then clockwise 1 the right one, 2 the bottom one and 3 the left one.
 */
export type Side = 0|1|2|3

/** A portion of a loop that takes one line of the grid, from a length along the loop to a farther one. */
export interface Portion {
    side: Side
    from: number
    to: number
}

/** A closed line, each of its points both where it lies in the arena and where it lies in the grid. */
export class Trace {


    /** How long the loop is in the arena. */
    public readonly length: number

    /** The length along the loop at each of its points. */
    public readonly starts: readonly number[]

    /**
     * @param world - Its points in the arena.
     * @param grid - The same points in the coordinates of the grid.
     */
    constructor(public readonly world: readonly Vector2[], public readonly grid: readonly Vector2[]){
        const starts: number[] = []
        let length = 0
        for(let index = 0; index < world.length; index++){
            starts.push(length)
            length += world[index].distance(world[(index + 1) % world.length])
        }
        this.starts = starts
        this.length = length
    }


    /** The point of the arena a length along the loop, wherever it starts over. */
    public worldAt(along: number): Vector2 {
        return this.#at(this.world, along)
    }

    /** The point of the grid there. */
    public gridAt(along: number): Vector2 {
        return this.#at(this.grid, along)
    }

    /** The points from a length to a farther one, those two included, in the arena or in the grid. */
    public path(of: "world"|"grid", from: number, to: number): Vector2[] {
        const points = this[of]
        const inner: Vector2[] = []
        this.#eachVertex(from, to, index => inner.push(points[index]))
        return [this.#at(points, from), ...inner, this.#at(points, to)]
    }

    /** The lengths along the loop where it turns sharply in the arena, between two others. */
    public cornersWithin(from: number, to: number): number[] {
        const corners: number[] = []
        this.#eachVertex(from, to, (index, along) => {
            if(this.#isSharp(index)) corners.push(along)
        })
        return corners
    }

    /** Does the loop turn sharply right at a length along it? */
    public cornerAt(along: number): boolean {
        const found: number[] = []
        this.#eachVertex(along - 1e-5, along + 1e-5, index => {
            if(this.#isSharp(index)) found.push(index)
        })
        return found.length > 0
    }

    /** The length between two others whose point of the arena is the closest to a point. */
    public closest(point: Vector2, from: number, to: number): number {
        const stops = [from]
        this.#eachVertex(from, to, (_, along) => stops.push(along))
        stops.push(to)
        let best = from
        let gap = Infinity
        for(let index = 0; index + 1 < stops.length; index++){
            const start = this.worldAt(stops[index])
            const side = this.worldAt(stops[index + 1]).minus(start)
            const square = side.dot(side)
            const share = square === 0 ? 0 : Math.min(1, Math.max(0, point.minus(start).dot(side) / square))
            const away = start.plus(side.times(share)).distance(point)
            if(away < gap){
                gap = away
                best = stops[index] + (stops[index + 1] - stops[index]) * share
            }
        }
        return best
    }


    #at(points: readonly Vector2[], along: number): Vector2 {
        const turned = modulo(along, this.length)
        let low = 0
        let high = this.starts.length - 1
        while(low < high){
            const middle = (low + high + 1) >> 1
            if(this.starts[middle] <= turned) low = middle
            else high = middle - 1
        }
        const next = (low + 1) % points.length
        const end = next === 0 ? this.length : this.starts[next]
        const span = end - this.starts[low]
        const share = span === 0 ? 0 : (turned - this.starts[low]) / span
        return points[low].plus(points[next].minus(points[low]).times(share))
    }

    /** Each point of the loop strictly between two lengths along it, in order. */
    #eachVertex(from: number, to: number, add: (index: number, along: number) => void): void {
        for(let turn = Math.floor(from / this.length); turn * this.length < to; turn++){
            for(let index = 0; index < this.starts.length; index++){
                const along = turn * this.length + this.starts[index]
                if(along > from + 1e-6 && along < to - 1e-6) add(index, along)
            }
        }
    }

    #isSharp(index: number): boolean {
        const count = this.world.length
        const into = this.world[index].minus(this.world[(index + count - 1) % count]).normalized
        const out = this.world[(index + 1) % count].minus(this.world[index]).normalized
        return !!into && !!out && into.dot(out) <= SHARP_COSINE
    }
}

/** A straight stretch of a loop of the grid, before it is gathered into portions. */
interface Stretch extends Portion {
    readonly direction: Vector2
    readonly tie: boolean
}

/**
 * A loop cut into the portions that each take a line of the grid: the stretches that face the same side of
 * the picture, two portions in a row always a quarter turn apart.
 *
 * @param diagonals - Give half of a side at 45 degrees to each of the two sides of the picture it lies
 * between, so the grid goes around it and diagonals follow it.
 *
 * @remarks
 * Without them a side at 45 degrees goes with the top or the bottom, so a symmetric arena stays so; but two
 * such sides a quarter turn apart never take the same one, or a diamond would be flat.
 */
export function portionsOf(trace: Trace, diagonals = false): Portion[] {
    // THE STRAIGHT STRETCHES, EACH WITH THE SIDE IT FACES //
    const stretches = straightStretches(trace)
    for(let index = 0; !diagonals && index < stretches.length; index++){
        const stretch = stretches[index]
        const before = stretches[(index + stretches.length - 1) % stretches.length]
        if(!before.tie || !stretch.tie || before.side !== stretch.side) continue
        if(Math.abs(before.direction.dot(stretch.direction)) > 1e-6) continue
        stretch.side = stretch.direction.y > 0 ? 1 : 3
    }
    // THOSE THAT FACE THE SAME SIDE MADE ONE, SHORT JOGS BENT INTO THEIR NEIGHBOURS //
    const faced = diagonals ? halved(stretches) : stretches.map(({ side, from, to }) => ({ side, from, to }))
    let portions: Portion[] = joined(faced, trace.length)
    for(;;){
        const jog = shortestJog(trace, portions)
        if(jog === null) break
        const count = portions.length
        const [before, after] = [(jog + count - 1) % count, (jog + 1) % count]
        const from = portions[before].from
        const span = modulo(portions[after].to - from, trace.length)
        const whole = { side: portions[before].side, from, to: from + span }
        const kept = portions.filter((_, index) => index !== jog && index !== after)
        kept[kept.indexOf(portions[before])] = whole
        portions = joined(kept, trace.length)
    }
    return linked(trace, portions)
}

/** The sides of the picture a stretch may take: two at 45 degrees, else its own. */
function facedBy({ side, tie, direction }: Stretch): Side[] {
    return tie ? [direction.x > 0 ? 0 : 2, direction.y > 0 ? 1 : 3] : [side]
}

/**
 * The stretches with each one at 45 degrees cut in two, each half taking the side it shares with the
 * stretch it ends against.
 */
function halved(stretches: readonly Stretch[]): Portion[] {
    const count = stretches.length
    return stretches.flatMap((stretch, index): Portion[] => {
        const { side, from, to, tie } = stretch
        if(!tie) return [{ side, from, to }]
        const sides = facedBy(stretch)
        const shared = (offset: number): Side|null => {
            const other = facedBy(stretches[modulo(index + offset, count)])
            const found = sides.filter(each => other.includes(each))
            return found.length === 1 ? found[0] : null
        }
        const [before, after] = [shared(-1), shared(1)]
        if(before === null && after === null) return [{ side, from, to }]
        const first = before ?? sides.find(each => each !== after)!
        const last = after ?? sides.find(each => each !== before)!
        const middle = (from + to) / 2
        return [{ side: first, from, to: middle }, { side: last, from: middle, to }]
    })
}

function straightStretches(trace: Trace): Stretch[] {
    const { grid, world, starts } = trace
    const sides = grid.map((from, index) => {
        const next = (index + 1) % grid.length
        return { index, move: grid[next].minus(from), length: world[index].distance(world[next]) }
    }).filter(side => side.move.length > 1e-9)
    const goesOn = (one: Vector2, other: Vector2): boolean => {
        const lengths = one.length * other.length
        return Math.abs(one.x * other.y - one.y * other.x) <= 1e-9 * lengths && one.dot(other) > 0
    }
    const first = sides.findIndex(({ move }, index) => {
        return !goesOn(sides[(index + sides.length - 1) % sides.length].move, move)
    })
    const ordered = [...sides.slice(first), ...sides.slice(0, first)]
    const stretches: { move: Vector2, from: number, to: number }[] = []
    for(const { index, move, length } of ordered){
        const last = stretches.at(-1)
        const from = starts[index] + (starts[index] < starts[ordered[0].index] ? trace.length : 0)
        if(last && goesOn(last.move, move)){
            last.move = last.move.plus(move)
            last.to = from + length
        } else stretches.push({ move, from, to: from + length })
    }
    return stretches.map(({ move, from, to }) => {
        const direction = move.times(1 / move.length)
        const across = Math.abs(direction.x) - Math.abs(direction.y)
        const side: Side = across >= -1e-9 ? direction.x > 0 ? 0 : 2 : direction.y > 0 ? 1 : 3
        return { side, from, to, direction, tie: Math.abs(across) <= 1e-9 }
    })
}

/** Portions in a loop, those in a row that take the same side made one. */
function joined(portions: readonly Portion[], length: number): Portion[] {
    const result: Portion[] = []
    for(const portion of portions){
        const last = result.at(-1)
        if(last && last.side === portion.side) last.to = last.from + modulo(portion.to - last.from, length)
        else result.push({ ...portion })
    }
    const [first] = result
    const last = result.at(-1)!
    if(result.length > 1 && last.side === first.side){
        last.to = last.from + modulo(first.to - last.from, length)
        result.shift()
    }
    return result
}

/** The shortest portion that only bends the two around it, which face the same side. */
function shortestJog(trace: Trace, portions: readonly Portion[]): number|null {
    const count = portions.length
    if(count <= 4) return null
    let found: number|null = null
    let shortest = JOG
    portions.forEach((portion, index) => {
        const before = portions[(index + count - 1) % count]
        const after = portions[(index + 1) % count]
        if(before.side !== after.side || (portion.side - before.side) % 2 === 0) return
        // THE LAST OF ITS SIDE STAYS: A LOOP GOES BY ALL FOUR //
        if(!portions.some(other => other !== portion && other.side === portion.side)) return
        const length = lengthOf(trace.path("grid", portion.from, portion.to))
        if(length < shortest){
            shortest = length
            found = index
        }
    })
    return found
}

/** The portions with, where two turn back, one between them taking the side the turn goes by. */
function linked(trace: Trace, portions: Portion[]): Portion[] {
    const result: Portion[] = []
    const copies = portions.map(portion => ({ ...portion }))
    copies.forEach((portion, index) => {
        result.push(portion)
        const next = copies[(index + 1) % copies.length]
        if((next.side - portion.side + 4) % 4 !== 2) return
        const at = portion.to
        const before = trace.gridAt(at).minus(trace.gridAt(at - 1e-4))
        const after = trace.gridAt(at + 1e-4).minus(trace.gridAt(at))
        const clockwise = before.x * after.y - before.y * after.x > 0
        const taken = Math.min(LINK, (portion.to - portion.from) / 3, (next.to - next.from) / 3)
        portion.to -= taken
        next.from += taken
        const side = (portion.side + (clockwise ? 1 : 3)) % 4 as Side
        result.push({ side, from: portion.to, to: portion.to + 2 * taken })
    })
    return result
}

/** A loop to walk: its trace and its portions. */
export interface Walked {
    readonly trace: Trace
    readonly portions: readonly Portion[]

    /** Does the grid go around its sides at 45 degrees, for diagonals to follow them? */
    readonly diagonals?: boolean

    /** The corners it takes in the grid as it is, none when its portions have to find their lines. */
    readonly exact?: Exact|null
}

/** A portion looking for its line along an axis: its column for 0, its row for 1. */
interface Line {
    readonly loop: number
    readonly index: number

    /** The points of the grid it goes by, as `[across the lines, along them]`. */
    readonly path: readonly [number, number][]

    /** The way out of its loop, across the lines. */
    readonly outward: 1|-1

    readonly target: number

    /** Which lines are placed first: those held on a side of the shape, then the longest. */
    readonly weight: number
}

/**
 * The corners the loops of an arena take in the grid, the outline first: each portion on a line of it, two
 * portions facing each other a cell apart at least, each as close as that lets to where it lies.
 *
 * @remarks
 * Corner `k` of a loop is where its portion `k` ends and the next one starts.
 *
 * @throws {@link Error} When no lines keep the portions apart without two loops of the grid meeting.
 */
export function cornersOf(loops: readonly Walked[]): Vector2[][] {
    const columns = linesOf(loops, 0)
    const rows = linesOf(loops, 1)
    const corners = loops.map(({ portions, exact }, loop) => {
        if(exact) return [...exact.corners]
        return portions.map((portion, index) => {
            const next = (index + 1) % portions.length
            const [upright, level] = portion.side % 2 === 1 ? [index, next] : [next, index]
            return new Vector2(columns.get(`${loop},${upright}`)!, rows.get(`${loop},${level}`)!)
        })
    })
    // SIDES AT 45 DEGREES ARE CHECKED ON THE POINTS OF THE GRID INSTEAD //
    if(!loops.some(loop => loop.exact)) checkApart(corners)
    return corners
}

/** The line each portion running across an axis takes along it. */
function linesOf(loops: readonly Walked[], axis: 0|1): Map<string, number> {
    const lines: Line[] = loops.flatMap(({ trace, portions, diagonals, exact }, loop) => {
        return portions.flatMap((portion, index) => {
            if(exact || portion.side % 2 === axis) return []
            const path = trace.path("grid", portion.from, portion.to).map(({ x, y }): [number, number] => {
                return axis === 0 ? [x, y] : [y, x]
            })
            const outward = (loop === 0 ? OUTWARD[portion.side] : -OUTWARD[portion.side]) as 1|-1
            const pointed = diagonals === true && isSlanted(trace.path("world", portion.from, portion.to))
            return [{ loop, index, path, outward, ...targetOf(path, outward, pointed) }]
        })
    })
    const places = new Map(lines.map((line, place) => [`${line.loop},${line.index}`, place]))
    const count = lines.length
    const gaps = new Float64Array(count * count).fill(-Infinity)
    const apart = (low: number, high: number): void => {
        gaps[low * count + high] = Math.max(gaps[low * count + high], 1)
    }
    // A LOOP GOES THE WAY OF ITS SIDE, A CELL AT LEAST FROM A LINE TO THE NEXT //
    loops.forEach(({ portions, exact }, loop) => portions.forEach((portion, index) => {
        if(exact || portion.side % 2 !== axis) return
        const length = portions.length
        const before = places.get(`${loop},${(index + length - 1) % length}`)!
        const after = places.get(`${loop},${(index + 1) % length}`)!
        const forward = portion.side < 2
        apart(forward ? before : after, forward ? after : before)
    }))
    // TWO PORTIONS FACING EACH OTHER STAY IN THEIR ORDER, A CELL APART //
    for(let one = 0; one < count; one++){
        for(let other = one + 1; other < count; other++){
            const gap = facingGap(lines[one], lines[other])
            if(gap === null) continue
            apart(gap > 0 ? one : other, gap > 0 ? other : one)
        }
    }
    return placed(lines, gaps)
}

/**
 * Where a portion would lie: on its longest side along a line of the grid, else amid its points, drawn a
 * little to the farthest of them out of its loop.
 *
 * @param pointed - Does it start and end at 45 degrees? Its line then goes through the farthest point.
 */
function targetOf(
    path: readonly [number, number][], outward: 1|-1, pointed: boolean,
): { target: number, weight: number } {
    let held: number|null = null
    let longest = HOLDING_LENGTH - 1e-9
    let sum = 0
    let total = 0
    let farthest = path[0][0]
    const farther = outward > 0 ? Math.max : Math.min
    for(const [across] of path) farthest = farther(farthest, across)
    for(let index = 0; index + 1 < path.length; index++){
        const [from, start] = path[index]
        const [to, end] = path[index + 1]
        const length = Math.hypot(to - from, end - start)
        sum += (from + to) / 2 * length
        total += length
        if(length > longest && Math.abs(to - from) <= SLANT * length){
            longest = length
            held = (from + to) / 2
        }
    }
    if(held !== null) return { target: held, weight: 100 + longest }
    if(pointed) return { target: farthest, weight: 100 + total }
    const mean = total === 0 ? path[0][0] : sum / total
    return { target: mean + (farthest - mean) * OUTWARD_PULL, weight: total }
}

/** Are the first and the last side of a path at 45 degrees? */
function isSlanted(path: readonly Vector2[]): boolean {
    const slanted = (from: Vector2, to: Vector2): boolean => {
        const [across, down] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)]
        return across > 1e-6 && Math.abs(across - down) <= 1e-6
    }
    // THE POINTS CUT AT THE ENDS OF A PORTION MAY REPEAT ONE OF ITS OWN //
    const points = path.filter((point, index) => index === 0 || point.distance(path[index - 1]) > 1e-6)
    return points.length > 1
        && slanted(points[0], points[1]) && slanted(points[points.length - 2], points[points.length - 1])
}

/** How far a second portion lies past a first one where they face each other, none if they do not. */
function facingGap(one: Line, other: Line): number|null {
    const extent = ({ path }: Line): [number, number] => {
        const values = path.map(point => point[1])
        return [Math.min(...values), Math.max(...values)]
    }
    const [a, b] = [extent(one), extent(other)]
    const from = Math.max(a[0], b[0])
    const to = Math.min(a[1], b[1])
    if(to - from <= FACING) return null
    const middle = (from + to) / 2
    const gap = acrossAt(other, middle) - acrossAt(one, middle)
    return Math.abs(gap) <= 1e-6 ? null : gap
}

/** Where a portion lies across at a point along it. */
function acrossAt({ path }: Line, along: number): number {
    for(let index = 0; index + 1 < path.length; index++){
        const [from, start] = path[index]
        const [to, end] = path[index + 1]
        if((along - start) * (along - end) <= 0 && start !== end){
            return from + (to - from) * (along - start) / (end - start)
        }
    }
    return path[0][0]
}

/** Whole lines as close to the wanted ones as the gaps let, the held ones placed first, then the longest. */
function placed(lines: readonly Line[], gaps: Float64Array): Map<string, number> {
    const count = lines.length
    for(let through = 0; through < count; through++){
        for(let from = 0; from < count; from++){
            const first = gaps[from * count + through]
            if(first === -Infinity) continue
            for(let to = 0; to < count; to++){
                const sum = first + gaps[through * count + to]
                if(sum > gaps[from * count + to]) gaps[from * count + to] = sum
            }
        }
    }
    for(let place = 0; place < count; place++){
        if(gaps[place * count + place] > 0) throw new Error("No lines of the grid keep the portions apart.")
    }
    const order = lines.map((_, place) => place).sort((one, other) => lines[other].weight - lines[one].weight)
    const values = new Array<number|undefined>(count)
    for(const place of order){
        let low = -Infinity
        let high = Infinity
        for(let other = 0; other < count; other++){
            const value = values[other]
            if(value === undefined) continue
            low = Math.max(low, value + gaps[other * count + place])
            high = Math.min(high, value - gaps[place * count + other])
        }
        // A HALF GOES OUT OF THE LOOP, SO TWO FACING PORTIONS ROUND ALIKE //
        const { target, outward } = lines[place]
        const wanted = outward > 0 ? Math.floor(target + 0.5 + 1e-9) : Math.ceil(target - 0.5 - 1e-9)
        values[place] = Math.min(high, Math.max(low, wanted))
    }
    return new Map(lines.map((line, place) => [`${line.loop},${line.index}`, values[place]!]))
}

/** Refuse loops of the grid that meet, themselves or one another, and holes out of the floor. */
function checkApart(loops: readonly (readonly Vector2[])[]): void {
    const sides = loops.flatMap((corners, loop) => corners.map((to, index) => {
        const from = corners[(index + corners.length - 1) % corners.length]
        return { loop, index, count: corners.length, from, to }
    }))
    for(let one = 0; one < sides.length; one++){
        for(let other = one + 1; other < sides.length; other++){
            const [a, b] = [sides[one], sides[other]]
            const next = Math.abs(a.index - b.index)
            if(a.loop === b.loop && (next === 1 || next === a.count - 1)) continue
            const meet = (axis: "x"|"y"): boolean => {
                return Math.max(a.from[axis], a.to[axis]) >= Math.min(b.from[axis], b.to[axis])
                    && Math.max(b.from[axis], b.to[axis]) >= Math.min(a.from[axis], a.to[axis])
            }
            if(!meet("x") || !meet("y")) continue
            throw new Error(`Two sides of the grid meet, from ${a.from} and ${b.from}.`)
        }
    }
    loops.slice(1).forEach((hole, index) => {
        const others = loops.filter((_, loop) => loop !== 0 && loop !== index + 1)
        if(!isInside(hole[0], loops[0]) || others.some(other => isInside(hole[0], other))){
            throw new Error(`A hole of the grid is not within its floor, at ${hole[0]}.`)
        }
    })
}

/** Is a point within a loop, off its sides? */
export function isInside({ x, y }: Vector2, corners: readonly Vector2[]): boolean {
    let within = false
    corners.forEach((to, index) => {
        const from = corners[(index + corners.length - 1) % corners.length]
        if((from.y > y) === (to.y > y)) return
        if(x < from.x + (y - from.y) / (to.y - from.y) * (to.x - from.x)) within = !within
    })
    return within
}

/** How long a path through points is. */
export function lengthOf(path: readonly Vector2[]): number {
    return path.slice(1).reduce((sum, point, index) => sum + point.distance(path[index]), 0)
}

/** The remainder of a division, never negative. */
export function modulo(value: number, base: number): number {
    return ((value % base) + base) % base
}
