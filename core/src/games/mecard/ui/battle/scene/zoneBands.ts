import type { Point } from "../../../../../engine/math"

/** What rounding may leave between two heights that are one, in meters. */
const ROUNDING = 1e-9

/** A convex piece of a zone lying within one meter of the grid, that meter being named by its top left. */
export interface ZonePiece {
    readonly column: number
    readonly row: number
    readonly points: readonly Point[]
}

/**
 * The zone a set of closed lines encloses, a point within an odd number of them being in it, cut into convex
 * pieces, none crossing a line of the grid of meters: a picture of a meter may be laid on each.
 *
 * @remarks
 * The lines may not cross each other.
 */
export function zonePieces(loops: readonly (readonly Point[])[]): ZonePiece[] {
    const sides = loops.flatMap(loop => {
        return loop.map((from, index) => [from, loop[(index + 1) % loop.length]] as const)
    })
    if(sides.length === 0) return []
    const heights = sides.map(([from]) => from.y)
    const low = Math.min(...heights)
    const high = Math.max(...heights)
    const cuts = new Set(heights)
    for(let line = Math.ceil(low); line < high; line++) cuts.add(line)
    const levels = [...cuts].sort((a, b) => a - b)
    const pieces: ZonePiece[] = []
    // A BAND BETWEEN TWO LEVELS HOLDS NO CORNER: THE SIDES CROSSING IT PAIR UP INTO TRAPEZOIDS //
    for(let index = 0; index + 1 < levels.length; index++){
        const top = levels[index]
        const bottom = levels[index + 1]
        if(bottom - top <= ROUNDING) continue
        const middle = (top + bottom) / 2
        const crossing = sides
            .filter(([from, to]) => (from.y > middle) !== (to.y > middle))
            .map(([from, to]) => {
                const at = (y: number) => from.x + (y - from.y) / (to.y - from.y) * (to.x - from.x)
                return { top: at(top), middle: at(middle), bottom: at(bottom) }
            })
            .sort((a, b) => a.middle - b.middle)
        for(let pair = 0; pair + 1 < crossing.length; pair += 2){
            const left = crossing[pair]
            const right = crossing[pair + 1]
            const trapezoid = [
                { x: left.top, y: top }, { x: right.top, y: top },
                { x: right.bottom, y: bottom }, { x: left.bottom, y: bottom },
            ]
            const first = Math.floor(Math.min(left.top, left.bottom) + ROUNDING)
            const last = Math.ceil(Math.max(right.top, right.bottom) - ROUNDING)
            for(let column = first; column < last; column++){
                const points = clipped(clipped(trapezoid, column, 1), column + 1, -1)
                if(areaOf(points) > ROUNDING) pieces.push({ column, row: Math.floor(middle), points })
            }
        }
    }
    return pieces
}

/** The area of a polygon. */
export function areaOf(points: readonly Point[]): number {
    let twice = 0
    for(let index = 0; index < points.length; index++){
        const from = points[index]
        const to = points[(index + 1) % points.length]
        twice += from.x * to.y - to.x * from.y
    }
    return Math.abs(twice) / 2
}

/** The part of a convex polygon on one side of an upright line: right of it for a way of 1, left for -1. */
function clipped(points: readonly Point[], line: number, way: 1|-1): Point[] {
    const kept: Point[] = []
    for(let index = 0; index < points.length; index++){
        const from = points[index]
        const to = points[(index + 1) % points.length]
        const inside = (from.x - line) * way >= 0
        if(inside) kept.push(from)
        if(inside !== (to.x - line) * way >= 0){
            const share = (line - from.x) / (to.x - from.x)
            kept.push({ x: line, y: from.y + share * (to.y - from.y) })
        }
    }
    return kept
}
