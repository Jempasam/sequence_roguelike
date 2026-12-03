import { Vector2 } from "../base/Vector2"

import { ArenaShape } from "./ArenaShape"
import type { Circle, Loop, OutlinePoint } from "./ArenaShape"

/** A corner of a cell, a meter from its top left one. */
type Corner = readonly [x: number, y: number]

/** A side of the floor of a cell, going around it clockwise, straight, or around a center for an arc. */
interface Edge {
    readonly from: Corner
    readonly to: Corner
    readonly center?: Corner
}

const TL: Corner = [0, 0]
const TR: Corner = [1, 0]
const BR: Corner = [1, 1]
const BL: Corner = [0, 1]

const side = (from: Corner, to: Corner, center?: Corner): Edge => ({ from, to, center })

/** The floor a whole cell, a half cut along a diagonal, and a quarter disc round toward a corner take. */
const WHOLE = [side(TL, TR), side(TR, BR), side(BR, BL), side(BL, TL)]
const HALVES = {
    lowerRight: [side(TR, BR), side(BR, BL), side(BL, TR)],
    upperLeft: [side(TL, TR), side(TR, BL), side(BL, TL)],
    lowerLeft: [side(TL, BR), side(BR, BL), side(BL, TL)],
    upperRight: [side(TL, TR), side(TR, BR), side(BR, TL)],
}
const ROUNDS = {
    topLeft: [side(TR, BR), side(BR, BL), side(BL, TR, BR)],
    topRight: [side(TL, BR, BL), side(BR, BL), side(BL, TL)],
    bottomRight: [side(TL, TR), side(TR, BL, TL), side(BL, TL)],
    bottomLeft: [side(TL, TR), side(TR, BR), side(BR, TL, TR)],
}

/** The cells a template is drawn with. */
const CELLS = ["M", "#", "/", "\\", "(", ")"]

/**
 * The shape an arena drawn as rows of cells of a meter has: `M` floor, `#` wall or outside, `/` and `\` half
 * a cell of floor along a diagonal, `(` and `)` a quarter of a disc rounding a corner of the floor on the
 * left or on the right. Which half, or which of the top and the bottom corner, is read from the whole cells
 * of floor around.
 *
 * @param holes - Round pillars added in the floor, in meters from the top left of the box of the floor.
 * @throws {@link Error} When the rows are not a rectangle of these cells, when the side of the floor of a
 * cell cannot be told, when the floor is empty or in more than one piece, or touches itself at a corner, and
 * as {@link ArenaShape} does.
 */
export function templateShape(rows: readonly string[], holes: readonly Circle[] = []): ArenaShape {
    const edges = new Map<string, Edge>()
    const keyOf = (from: Corner, to: Corner): string => `${from}>${to}`
    rows.forEach((row, y) => {
        if(row.length !== rows[0].length){
            throw new Error(`Row ${y + 1} of the template has ${row.length} cells, the first has ${rows[0].length}.`)
        }
        for(let x = 0; x < row.length; x++){
            const floor = floorOf(rows, x, y)
            const placed = (corner: Corner): Corner => [x + corner[0], y + corner[1]]
            for(const { from, to, center } of floor){
                const edge = side(placed(from), placed(to), center && placed(center))
                // A SIDE SHARED BY TWO CELLS OF FLOOR IS INSIDE THE FLOOR: IT IS NO SIDE OF IT //
                const back = keyOf(edge.to, edge.from)
                if(!edge.center && edges.has(back)) edges.delete(back)
                else edges.set(keyOf(edge.from, edge.to), edge)
            }
        }
    })
    if(edges.size === 0) throw new Error("The template holds no floor: write some \"M\".")
    const loops = chained([...edges.values()])
    const outlines = loops.filter(loop => areaOf(loop) > 0)
    if(outlines.length > 1) throw new Error("The floor of the template must be one piece: its parts do not touch.")
    const [outline] = outlines
    const inner = loops.filter(loop => loop !== outline)
    // The holes given are counted from the box of the floor, the loops from the rows.
    const ends = outline.flatMap(edge => [edge.from, edge.to])
    const box = new Vector2(Math.min(...ends.map(([x]) => x)), Math.min(...ends.map(([, y]) => y)))
    const round = holes.map(({ center, radius }) => ({ center: center.plus(box), radius }))
    return new ArenaShape(loopOf(outline), [...inner.map(loopOf), ...round])
}

/** The sides of the floor of the cell at a column and a row, none for a wall. */
function floorOf(rows: readonly string[], x: number, y: number): readonly Edge[] {
    const cell = rows[y][x]
    if(!CELLS.includes(cell)){
        throw new Error(`Row ${y + 1} of the template holds "${cell}": write one of ${CELLS.join(" ")}.`)
    }
    if(cell === "M") return WHOLE
    if(cell === "#") return []
    const whole = (dx: number, dy: number): boolean => rows[y + dy]?.[x + dx] === "M"
    const pick = (
        first: boolean, second: boolean, one: readonly Edge[], other: readonly Edge[],
    ): readonly Edge[] => {
        if(first === second){
            throw new Error(`Which side of the "${cell}" of row ${y + 1}, column ${x + 1}, is floor cannot be told.`)
        }
        return first ? one : other
    }
    if(cell === "/"){
        const before = whole(-1, 0) || whole(0, -1)
        return pick(whole(1, 0) || whole(0, 1), before, HALVES.lowerRight, HALVES.upperLeft)
    }
    if(cell === "\\"){
        const after = whole(1, 0) || whole(0, -1)
        return pick(whole(-1, 0) || whole(0, 1), after, HALVES.lowerLeft, HALVES.upperRight)
    }
    const [top, bottom] = cell === "(" ? [ROUNDS.topLeft, ROUNDS.bottomLeft] : [ROUNDS.topRight, ROUNDS.bottomRight]
    return pick(whole(0, 1), whole(0, -1), top, bottom)
}

/** The sides chained into closed loops. */
function chained(edges: readonly Edge[]): Edge[][] {
    const from = new Map<string, Edge>()
    for(const edge of edges){
        const key = `${edge.from}`
        if(from.has(key)) throw new Error(`The floor of the template touches itself at the corner ${key}.`)
        from.set(key, edge)
    }
    const loops: Edge[][] = []
    while(from.size > 0){
        const loop: Edge[] = []
        let next = from.values().next().value
        while(next){
            from.delete(`${next.from}`)
            loop.push(next)
            next = from.get(`${next.to}`)
        }
        loops.push(loop)
    }
    return loops
}

/** Twice the area a loop turns around, by its corners: positive for the outline, negative for a hole. */
function areaOf(loop: readonly Edge[]): number {
    return loop.reduce((sum, { from, to }) => sum + from[0] * to[1] - to[0] * from[1], 0)
}

/** The loop of an outline, the straight sides that go on the same way made one. */
function loopOf(edges: readonly Edge[]): Loop {
    const goesOn = (one: Edge, next: Edge): boolean => {
        if(one.center || next.center) return false
        const cross = (one.to[0] - one.from[0]) * (next.to[1] - next.from[1])
            - (one.to[1] - one.from[1]) * (next.to[0] - next.from[0])
        return cross === 0
    }
    const points: OutlinePoint[] = edges.flatMap((edge, index) => {
        if(goesOn(edge, edges[(index + 1) % edges.length])) return []
        const { to, center } = edge
        return [{ at: new Vector2(...to), ...center ? { center: new Vector2(...center) } : {} }]
    })
    return { points }
}
