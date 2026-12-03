import { Vector2 } from "../../sim/base/Vector2"
import type { Meant, Step } from "./arenaSteps"
import { modulo } from "./arenaWalk"
import type { Trace } from "./arenaWalk"

/** What rounding may leave between two positions that are the same. */
const SAME = 1e-6

/** A loop the grid takes as it is: its corners in the grid, and how far along the arena each one stands. */
export interface Exact {
    readonly corners: readonly Vector2[]
    readonly alongs: readonly number[]
}

/** Is a move level, upright or at 45 degrees? */
function isEighth({ x, y }: Vector2): boolean {
    const [across, down] = [Math.abs(x), Math.abs(y)]
    return across <= SAME || down <= SAME || Math.abs(across - down) <= SAME
}

/** Where a loop turns, as the places of those points among its own. */
function turnsOf(points: readonly Vector2[]): number[] {
    const count = points.length
    return points.map((_, index) => index).filter(index => {
        const into = points[index].minus(points[modulo(index - 1, count)])
        const out = points[(index + 1) % count].minus(points[index])
        const aside = Math.abs(into.x * out.y - into.y * out.x) > SAME * into.length * out.length
        return aside || into.dot(out) < 0
    })
}

/** Is a loop made of straight sides and sides at 45 degrees only, one of these at least? */
export function isSlantedLoop(points: readonly Vector2[]): boolean {
    const corners = turnsOf(points).map(index => points[index])
    const moves = corners.map((from, index) => corners[(index + 1) % corners.length].minus(from))
    return moves.every(isEighth) && moves.some(({ x, y }) => Math.abs(x) > SAME && Math.abs(y) > SAME)
}

/** A loop of four sides standing on its tips: where they lie across and down, and its middle. */
export interface Rhombus {
    readonly left: number
    readonly right: number
    readonly top: number
    readonly bottom: number
    readonly middle: Vector2
}

/**
 * A loop as a rhombus not at 45 degrees: four corners, two level with its middle, two over and under it;
 * none otherwise.
 */
export function rhombusOf(points: readonly Vector2[]): Rhombus|null {
    const corners = turnsOf(points).map(index => points[index])
    if(corners.length !== 4 || isSlantedLoop(points)) return null
    const xs = corners.map(corner => corner.x)
    const ys = corners.map(corner => corner.y)
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const middle = new Vector2((left + right) / 2, (top + bottom) / 2)
    const tips = [
        new Vector2(left, middle.y), new Vector2(right, middle.y),
        new Vector2(middle.x, top), new Vector2(middle.x, bottom),
    ]
    const stands = tips.every(tip => corners.some(corner => corner.distance(tip) <= SAME))
    return stands ? { left, right, top, bottom, middle } : null
}

/**
 * The corners of a loop the grid can take as it is, none otherwise: its sides straight or at 45 degrees, one
 * of these at least, in the arena as in the grid, its corners on points of the grid.
 *
 * @param slack - How far from a point of the grid a corner may lie and be put on it.
 */
export function exactOf(trace: Trace, slack: number): Exact|null {
    if(!isSlantedLoop(trace.world) && !rhombusOf(trace.world)) return null
    const turns = turnsOf(trace.world)
    const corners: Vector2[] = []
    for(const index of turns){
        const { x, y } = trace.grid[index]
        const put = new Vector2(Math.round(x), Math.round(y))
        if(Math.abs(put.x - x) > slack || Math.abs(put.y - y) > slack) return null
        corners.push(put)
    }
    const kept = corners.every((from, place) => {
        const next = (place + 1) % corners.length
        const move = corners[next].minus(from)
        const meant = trace.world[turns[next]].minus(trace.world[turns[place]])
        const way = (value: number): number => Math.abs(value) <= SAME ? 0 : Math.sign(value)
        return isEighth(move) && way(move.x) === way(meant.x) && way(move.y) === way(meant.y)
    })
    return kept ? { corners, alongs: turns.map(index => trace.starts[index]) } : null
}

/**
 * The points an exact loop goes through, a cell from each to the next, straight or across it, none of which
 * ever moves.
 *
 * @param corners - Its corners, once lines are added to the grid.
 * @throws {@link Error} When such a line crosses a side at 45 degrees, which is then none in the grid.
 */
export function exactSteps(
    trace: Trace, { alongs }: Exact, corners: readonly Vector2[], meant: Meant|null,
): Step[] {
    return corners.flatMap((start, place) => {
        const next = (place + 1) % corners.length
        const move = corners[next].minus(start)
        if(!isEighth(move)) throw new Error(`A line of the grid crosses a side at 45 degrees from ${start}.`)
        const count = Math.max(Math.abs(move.x), Math.abs(move.y))
        const from = alongs[place]
        const to = from + modulo(alongs[next] - from, trace.length)
        return Array.from({ length: count }, (_, index) => {
            const column = start.x + move.x * index / count
            const row = start.y + move.y * index / count
            let along = from + (to - from) * index / count
            if(meant && index > 0) along = trace.closest(meant(column, row), from, to)
            return { column, row, along, held: true }
        })
    })
}
