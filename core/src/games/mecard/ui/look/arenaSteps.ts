import { Vector2 } from "../../sim/base/Vector2"
import { modulo } from "./arenaWalk"
import type { Trace, Walked } from "./arenaWalk"

/** How far along its loop a point of a straight side may be taken from where its step was first shared. */
const ANCHOR_REACH = 2

/** A point of a loop of the grid, and how far along the loop of the arena it stands. */
export interface Step {
    readonly column: number
    readonly row: number
    along: number

    /** Stands on a sharp corner, which it never leaves. */
    readonly held: boolean
}

/** Where a point of the grid is meant to stand in the arena. */
export type Meant = (column: number, row: number) => Vector2

/**
 * The points a loop of the grid goes through, a cell from each to the next, shared along the length of their
 * portion, one on each sharp corner it has room for.
 */
export function stepsOf({ trace, portions }: Walked, corners: readonly Vector2[]): Step[] {
    return portions.flatMap(({ from, to }, index) => {
        const start = corners[(index + corners.length - 1) % corners.length]
        const move = corners[index].minus(start)
        const count = Math.abs(move.x) + Math.abs(move.y)
        const knots = knotsOf(trace, from, to, count)
        return Array.from({ length: count }, (_, place) => {
            const after = knots.findIndex(knot => knot[0] > place)
            const [low, begin] = knots[after - 1]
            const [high, end] = knots[after]
            const at = start.plus(move.times(place / count))
            return {
                column: Math.round(at.x), row: Math.round(at.y),
                along: begin + (end - begin) * (place - low) / (high - low),
                held: place === 0 ? trace.cornerAt(from) : knots.some(knot => knot[0] === place),
            }
        })
    })
}

/**
 * The steps with those meant on a straight side of the loop held there, so the floor along it stays where the
 * meters of the arena are, the others shared between them: the slanted and curved parts take up what the grid
 * and the arena differ by. A step on a sharp corner no such step stands on stays there.
 */
export function anchored(steps: Step[], trace: Trace, meant: Meant): Step[] {
    const count = steps.length
    const straight = steps.map((_, index) => anchorOf(steps, index, trace, meant))
    const isTaken = (along: number): boolean => straight.some(other => {
        return other !== null && Math.abs(modulo(other - along + 1, trace.length) - 1) <= 1e-6
    })
    let anchors = steps.flatMap((step, index) => {
        const alone = step.held && trace.cornerAt(step.along) && !isTaken(step.along)
        const along = alone ? modulo(step.along, trace.length) : straight[index]
        return along === null ? [] : [{ index, along }]
    })
    // THOSE THAT WOULD GO BACK ALONG THE LOOP ARE LEFT FREE //
    for(let at = 0; anchors.length > 1 && at < anchors.length;){
        const next = (at + 1) % anchors.length
        const ahead = modulo(anchors[next].along - anchors[at].along, trace.length)
        const apart = modulo(anchors[next].index - anchors[at].index - 1, count) + 1
        // MOST OF THE WAY AROUND IN FEW STEPS IS A STEP BACK //
        if(ahead > 1e-6 && (ahead < trace.length / 2 || apart > count / 2)) at++
        else {
            anchors = anchors.filter((_, index) => index !== next)
            at = 0
        }
    }
    if(anchors.length === 0) return steps
    const result = [...steps]
    anchors.forEach(({ index, along }, place) => {
        const next = anchors[(place + 1) % anchors.length]
        const apart = modulo(next.index - index - 1, count) + 1
        const length = modulo(next.along - along - 1e-6, trace.length) + 1e-6
        const knots = knotsOf(trace, along, along + length, apart)
        for(let offset = 0; offset < apart; offset++){
            const after = knots.findIndex(knot => knot[0] > offset)
            const [low, begin] = knots[after - 1]
            const [high, end] = knots[after]
            const at = (index + offset) % count
            result[at] = {
                column: steps[at].column, row: steps[at].row,
                along: begin + (end - begin) * (offset - low) / (high - low),
                held: offset === 0 || knots.some(knot => knot[0] === offset),
            }
        }
    })
    return result
}

/** The length along a loop where it goes through the point a step is meant at, on a side going its way. */
function anchorOf(steps: readonly Step[], index: number, trace: Trace, meant: Meant): number|null {
    const step = steps[index]
    const point = meant(step.column, step.row)
    const before = steps[(index + steps.length - 1) % steps.length]
    const after = steps[(index + 1) % steps.length]
    const ways = [
        new Vector2(step.column - before.column, step.row - before.row),
        new Vector2(after.column - step.column, after.row - step.row),
    ]
    for(let side = 0; side < trace.world.length; side++){
        const from = trace.world[side]
        const move = trace.world[(side + 1) % trace.world.length].minus(from)
        const length = move.length
        const follows = ways.some(way => {
            return Math.abs(way.x * move.y - way.y * move.x) <= 1e-9 && way.dot(move) > 0
        })
        if(!follows) continue
        const reached = point.minus(from)
        const along = reached.dot(move) / length
        if(Math.abs(reached.x * move.y - reached.y * move.x) / length > 1e-6) continue
        if(along < -1e-6 || along > length + 1e-6) continue
        const found = trace.starts[side] + along
        const away = modulo(found - step.along, trace.length)
        if(Math.min(away, trace.length - away) <= ANCHOR_REACH) return modulo(found, trace.length)
    }
    return null
}

/**
 * The steps held between two lengths along a loop a number of steps apart, as how many steps from the first
 * and how far along: those two, and a step for each sharp corner between them that has room for one.
 */
function knotsOf(trace: Trace, from: number, to: number, count: number): [number, number][] {
    const held: [number, number][] = []
    for(const along of trace.cornersWithin(from, to)){
        const last = held.at(-1)?.[0] ?? 0
        const wanted = Math.max(last + 1, Math.round((along - from) / (to - from) * count))
        const place = Math.min(wanted, count - 1)
        if(place > last) held.push([place, along])
    }
    return [[0, from], ...held, [count, to]]
}
