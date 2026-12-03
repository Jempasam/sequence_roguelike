import type { Step } from "./arenaSteps"
import { modulo } from "./arenaWalk"
import type { Trace } from "./arenaWalk"

/** The share of the shorter side by a corner on a curve its diagonal takes: that of a regular octagon. */
const OCTAGON = 1 / (2 + Math.SQRT2)

/** How far off the line across it a stretch of the arena may bulge, as a share of it, to be cut straight. */
const BULGE = 0.3

/** A corner of a loop of the grid cut by a diagonal, so many cells long each way. */
interface Bevel {
    /** The step the diagonal starts from, and the one it ends on, twice the size farther. */
    readonly start: number
    readonly size: number

    /** The steps along the diagonal, between those two. */
    readonly inner: readonly Step[]
}

const key = (column: number, row: number): string => `${column},${row}`

/**
 * The loops of a grid with a diagonal in place of each of their corners the arena does not turn sharply amid:
 * on a curve, or on a side cut at 45 degrees.
 */
export function bevelled(
    traces: readonly Trace[], loops: readonly Step[][], exact: readonly boolean[],
): Step[][] {
    const taken = new Set(loops.flatMap(steps => steps.map(({ column, row }) => key(column, row))))
    const cells = new Set<string>()
    // THE CELLS THE EXACT LOOPS CROSS ARE TAKEN ALREADY //
    loops.forEach((steps, loop) => exact[loop] && steps.forEach((from, index) => {
        const to = steps[(index + 1) % steps.length]
        if(from.column === to.column || from.row === to.row) return
        cells.add(key(Math.min(from.column, to.column), Math.min(from.row, to.row)))
    }))
    return loops.map((steps, loop) => {
        return exact[loop] ? steps : cut(steps, bevelsOf(traces[loop], steps, taken, cells))
    })
}

/** The diagonals a loop takes, each noting the points and the cells it uses. */
function bevelsOf(trace: Trace, steps: readonly Step[], taken: Set<string>, cells: Set<string>): Bevel[] {
    const count = steps.length
    const step = (index: number): Step => steps[modulo(index, count)]
    const corners = steps.map((_, index) => index).filter(index => {
        const [before, at, after] = [step(index - 1), step(index), step(index + 1)]
        return at.column - before.column !== after.column - at.column
    })
    return corners.flatMap((corner, place) => {
        const before = corners[modulo(place - 1, corners.length)]
        const after = corners[modulo(place + 1, corners.length)]
        const side = Math.min(modulo(corner - before, count), modulo(after - corner, count))
        // A DIAGONAL REACHES A SHARP CORNER, ELSE LEAVES A STRAIGHT STEP BEFORE THE NEXT ONE //
        const usual = Math.floor((side - 1) / 2)
        const sharp = (toward: number, way: 1|-1): number => {
            const length = modulo((toward - corner) * way, count)
            for(let far = 1; far <= length; far++){
                if(trace.cornerAt(step(corner + way * far).along)) return far
            }
            return Math.floor((length - 1) / 2)
        }
        const most = Math.max(usual, Math.min(sharp(before, -1), sharp(after, 1)))
        const wanted = Math.max(1, Math.round(side * OCTAGON))
        const sizes = Array.from({ length: Math.max(0, most) }, (_, index) => index + 1)
        const fitting = sizes.filter(size => {
            const [from, to] = [step(corner - size), step(corner + size)]
            return followed(trace, from, to) && (size <= usual || straight(trace, from, to))
        })
        // THOSE ENDING ON SHARP CORNERS FIRST, THE LONGEST AHEAD, THEN THE CLOSEST TO THE WANTED ONE //
        const exact = (size: number): number => {
            const ends = [step(corner - size), step(corner + size)]
            return ends.every(end => trace.cornerAt(end.along)) ? size : 0
        }
        fitting.sort((one, other) => {
            return exact(other) - exact(one) || Math.abs(one - wanted) - Math.abs(other - wanted)
        })
        for(const size of fitting){
            const found = laid(trace, steps, corner, size, taken, cells)
            if(found) return [found]
        }
        return []
    })
}

/** Is the arena between two steps closer to the line across them than to a square corner? */
function followed(trace: Trace, from: Step, to: Step): boolean {
    const length = modulo(to.along - from.along, trace.length)
    if(length < 1e-6 || trace.cornersWithin(from.along, from.along + length).length > 0) return false
    const path = trace.path("world", from.along, from.along + length)
    const start = path[0]
    const across = path[path.length - 1].minus(start)
    if(across.length < 1e-6) return false
    return path.every(point => {
        const reached = point.minus(start)
        const away = Math.abs(reached.x * across.y - reached.y * across.x) / across.length
        return away <= BULGE * across.length
    })
}

/** Does the arena between two steps run straight at 45 degrees? */
function straight(trace: Trace, from: Step, to: Step): boolean {
    const length = modulo(to.along - from.along, trace.length)
    const path = trace.path("world", from.along, from.along + length)
    const across = path[path.length - 1].minus(path[0])
    if(Math.abs(Math.abs(across.x) - Math.abs(across.y)) > 1e-6) return false
    return path.every(point => {
        const reached = point.minus(path[0])
        return Math.abs(reached.x * across.y - reached.y * across.x) <= 1e-6 * across.length
    })
}

/** The diagonal of a size at a corner, none when it would meet another side of a loop. */
function laid(
    trace: Trace, steps: readonly Step[], corner: number, size: number,
    taken: Set<string>, cells: Set<string>,
): Bevel|null {
    const count = steps.length
    const step = (index: number): Step => steps[modulo(index, count)]
    const [from, to] = [step(corner - size), step(corner + size)]
    const across = Math.sign(to.column - from.column)
    const down = Math.sign(to.row - from.row)
    const removed = new Set<string>()
    for(let offset = 1 - size; offset < size; offset++){
        removed.add(key(step(corner + offset).column, step(corner + offset).row))
    }
    const length = modulo(to.along - from.along, trace.length)
    const inner: Step[] = Array.from({ length: size - 1 }, (_, index) => ({
        column: from.column + across * (index + 1), row: from.row + down * (index + 1),
        along: from.along + length * (index + 1) / size, held: false,
    }))
    const used = (point: string): boolean => taken.has(point) && !removed.has(point)
    if(inner.some(({ column, row }) => used(key(column, row)))) return null
    const crossed: string[] = []
    for(let index = 0; index < size; index++){
        const [column, row] = [from.column + across * index, from.row + down * index]
        // THE TWO CORNERS OF THE CELL OFF THE DIAGONAL STAND ON NO LOOP //
        if(used(key(column + across, row)) || used(key(column, row + down))) return null
        const cell = key(Math.min(column, column + across), Math.min(row, row + down))
        if(cells.has(cell)) return null
        crossed.push(cell)
    }
    for(const point of removed) taken.delete(point)
    for(const { column, row } of inner) taken.add(key(column, row))
    for(const cell of crossed) cells.add(cell)
    return { start: modulo(corner - size, count), size, inner }
}

/** The steps of a loop with the corners cut by its diagonals. */
function cut(steps: readonly Step[], bevels: readonly Bevel[]): Step[] {
    const removed = new Set<number>()
    for(const { start, size } of bevels){
        for(let offset = 1; offset < 2 * size; offset++) removed.add((start + offset) % steps.length)
    }
    return steps.flatMap((step, index) => {
        if(removed.has(index)) return []
        return [step, ...bevels.find(bevel => bevel.start === index)?.inner ?? []]
    })
}
