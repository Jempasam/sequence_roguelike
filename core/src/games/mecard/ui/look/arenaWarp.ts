import { Vector2 } from "../../sim/base/Vector2"
import type { ArenaGrid } from "./arenaGrid"
import { ARENA_SLANTS, diagonalEnds, endSource, goingOn, meetingOf, meetingSource } from "./arenaSlants"
import type { Family } from "./arenaSlants"
import { modulo } from "./arenaWalk"

/**
 * The first block of the picture of an arena, one picture for each look: 9 cells by 9, a meter each, `#` wall
 * and `.` floor. Its frame and the four walls sticking out of it show what lies around a floor, its middle
 * block what stands amid one. The slanted block, for the diagonals, lies right of it.
 */
export const ARENA_SHEET: readonly string[] = [
    "#########",
    "#..###..#",
    "#.......#",
    "##.###.##",
    "##.###.##",
    "##.###.##",
    "#.......#",
    "#..###..#",
    "#########",
]

/** How many cells a side of the first block has. */
export const ARENA_SHEET_CELLS = ARENA_SHEET.length

/** How many cells wide and high the whole picture is, its two blocks side by side. */
export const ARENA_PICTURE_SIZE = new Vector2(
    ARENA_SHEET_CELLS + ARENA_SLANTS[0].length, ARENA_SLANTS.length,
)

/** Where the slanted block starts in the picture. */
const SLANTS_START = new Vector2(ARENA_SHEET_CELLS, 0)

/** Where a quarter of a cell lies: left or right, upper or lower. */
type Way = -1|1

/** Is the cell so many columns and rows away of the other kind than floor, or floor? */
type Neighbour = (column: number, row: number) => boolean

/** The quarters of a cell, as their ways from its middle. */
const QUARTERS: readonly (readonly [Way, Way])[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]]

/**
 * The deep cells around a floor, each with the way the floor lies from it, the one to take first when two are
 * as close: under it, on its left, over it, on its right.
 */
const DEEP: readonly { readonly way: readonly [number, number], readonly cell: Vector2 }[] = [
    { way: [0, 1], cell: new Vector2(4, 0) },
    { way: [-1, 0], cell: new Vector2(8, 4) },
    { way: [0, -1], cell: new Vector2(4, 8) },
    { way: [1, 0], cell: new Vector2(0, 4) },
]

/** The deep cell of the block in the middle. */
const DEEP_MIDDLE = new Vector2(4, 4)

/** Triangles cut from the picture: each vertex its point of the arena, then its point of the picture. */
export interface WarpMesh {
    /** `x, y, u, v` per vertex: meters of the arena, cells of the picture. */
    readonly vertices: readonly number[]

    /** Three vertices a triangle, none lying over another. */
    readonly indices: readonly number[]
}

const isSheetFloor = (x: number, y: number): boolean => ARENA_SHEET[y]?.[x] === "."

const sheetFamily = (x: number, y: number): Family => {
    return x >= 3 && x <= 5 && y >= 3 && y <= 5 ? "middle" : "around"
}

/**
 * What a quarter of a cell of wall faces: the sides of floor it shows, its own or else those across the cell,
 * a corner of floor it only meets, or nothing.
 */
function wallCase(floor: Neighbour, across: Way, level: Way): string {
    if(!floor(across, 0) && !floor(0, level) && floor(across, level)) return `corner ${across} ${level}`
    const x = floor(across, 0) ? across : floor(-across, 0) ? -across : 0
    const y = floor(0, level) ? level : floor(0, -level) ? -level : 0
    if(x !== 0 || y !== 0) return `side ${x} ${y}`
    const met = QUARTERS.filter(([dx, dy]) => floor(dx, dy))
    const shown = met.length === 1
        ? met[0]
        : met.find(([dx, dy]) => (dx === across && dy === -level) || (dx === -across && dy === level))
    return shown ? `corner ${shown[0]} ${shown[1]}` : "deep"
}

/** What a quarter of a cell of floor faces, and where the wall it faces lies, none for a clear one. */
function floorCase(wall: Neighbour, across: Way, level: Way): { kind: string, at: [number, number]|null } {
    const beside = wall(across, 0)
    const ahead = wall(0, level)
    if(ahead) return { kind: beside ? "both" : "level", at: [0, level] }
    if(beside) return { kind: "across", at: [across, 0] }
    if(wall(across, level)) return { kind: "corner", at: [across, level] }
    return { kind: "clear", at: null }
}

/** The cells of the picture showing each case of wall, by family, and each case of floor, by quarter. */
const SOURCES = sources()

function sources(): ReadonlyMap<string, readonly Vector2[]> {
    const found = new Map<string, Vector2[]>()
    const add = (key: string, cell: Vector2): void => {
        found.set(key, [...found.get(key) ?? [], cell])
    }
    for(let y = 0; y < ARENA_SHEET_CELLS; y++){
        for(let x = 0; x < ARENA_SHEET_CELLS; x++){
            const cell = new Vector2(x, y)
            if(isSheetFloor(x, y)){
                const wall: Neighbour = (dx, dy) => !isSheetFloor(x + dx, y + dy)
                for(const [across, level] of QUARTERS){
                    const { kind, at } = floorCase(wall, across, level)
                    const family = at ? sheetFamily(x + at[0], y + at[1]) : "around"
                    add(`floor ${across} ${level} ${family} ${kind}`, cell)
                }
            } else {
                // A WHOLE CELL SHOWS A CASE WHEN ITS FOUR QUARTERS DO //
                const floor: Neighbour = (dx, dy) => isSheetFloor(x + dx, y + dy)
                const cases = new Set(QUARTERS.map(([across, level]) => wallCase(floor, across, level)))
                const [first] = cases
                if(cases.size === 1 && first !== "deep") add(`wall ${sheetFamily(x, y)} ${first}`, cell)
            }
        }
    }
    return found
}

/** The cell the farthest from the middle of the picture. */
function outermost(list: readonly Vector2[]): Vector2 {
    const away = ({ x, y }: Vector2): number => Math.abs(x - 4) + Math.abs(y - 4)
    return list.reduce((best, cell) => away(cell) > away(best) ? cell : best)
}

/** A line cut from the picture over one cell of the grid, as the lengths along it. */
class Line {


    /** The shares of its length where it turns. */
    public readonly turns: readonly number[]

    constructor(points: readonly Vector2[]){
        this.#points = points
        let length = 0
        const lengths = points.map((point, index) => {
            if(index > 0) length += point.distance(points[index - 1])
            return length
        })
        this.#shares = lengths.map(along => length === 0 ? 0 : along / length)
        this.turns = this.#shares.slice(1, -1)
    }


    /** The point a share of the way along it. */
    public at(share: number): Vector2 {
        let index = 1
        while(index < this.#points.length - 1 && this.#shares[index] < share) index++
        const span = this.#shares[index] - this.#shares[index - 1]
        const part = span === 0 ? 0 : (share - this.#shares[index - 1]) / span
        return this.#points[index - 1].plus(this.#points[index].minus(this.#points[index - 1]).times(part))
    }


    readonly #points: readonly Vector2[]
    readonly #shares: readonly number[]
}

/** The shares to cut a cell at: its middle, its ends, where its sides turn and where others are asked. */
function cuts(one: Line, other: Line, asked: readonly number[]): number[] {
    const all = [0, 0.5, 1, ...one.turns, ...other.turns, ...asked].sort((a, b) => a - b)
    return all.filter((share, index) => index === 0 || share - all[index - 1] > 1e-6)
}

/** Where a cell lies along an axis in meters, and how many it is meant to take. */
interface Extent {
    readonly from: number
    readonly size: number
}

/** The shares of a cell where a half or a whole meter passes. */
function meterShares({ from, size }: Extent): number[] {
    const shares: number[] = []
    for(let half = Math.floor(from * 2) + 1; half / 2 < from + size - 1e-6; half++){
        shares.push((half / 2 - from) / size)
    }
    return shares
}

/**
 * Where the picture is read, as a share of its cell along an axis, for a share of a part of a cell read by
 * the meters: a piece that repeats goes on from meter to meter; one by an edge keeps its scale from that edge
 * when its cell is thinner than a meter, which cuts its middle off.
 *
 * @param middle - The share amid the part.
 */
function read(share: number, middle: number, { from, size }: Extent, runs: boolean): number {
    if(runs){
        const meter = Math.floor(from + middle * size + 1e-9)
        return Math.min(1, Math.max(0, from + share * size - meter))
    }
    if(size >= 1) return share
    return middle < 0.5 ? share * size : 1 - (1 - share) * size
}

/** A point of the arena and the point of the picture it shows. */
interface Cut {
    readonly at: Vector2
    readonly u: number
    readonly v: number
}

/** What a quarter of a cell takes from the picture, and whether it repeats across and down. */
interface Piece {
    /**
     * The cell of the picture to cut, for the quarter of it that is read: along an axis a piece repeats, that
     * may be the other quarter than the one of the cell of the grid, and only its own shows the right thing.
     */
    readonly cell: (across: Way, level: Way) => Vector2

    readonly runs: readonly [boolean, boolean]
}

/** Does what a quarter of floor faces repeat across and down? */
function floorRuns(kind: string): [boolean, boolean] {
    return [kind === "clear" || kind === "level", kind === "clear" || kind === "across"]
}

/** The same for a quarter of wall: deep, or along a single side. */
function wallRuns(shown: string): [boolean, boolean] {
    if(shown === "deep") return [true, true]
    const [kind, x, y] = shown.split(" ")
    return [kind === "side" && x === "0", kind === "side" && y === "0"]
}

/** Does a loop of the grid, one without hollow, turn the same way at all its corners? */
function isConvex(corners: readonly Vector2[]): boolean {
    const turns = corners.map((at, index) => {
        const into = at.minus(corners[(index + corners.length - 1) % corners.length])
        const out = corners[(index + 1) % corners.length].minus(at)
        return Math.sign(into.x * out.y - into.y * out.x)
    })
    return turns.every(way => way >= 0) || turns.every(way => way <= 0)
}

/** Builds the mesh of a grid, a cell at a time. */
class Painting {


    public readonly vertices: number[] = []
    public readonly indices: number[] = []

    constructor(grid: ArenaGrid, metric: boolean){
        this.#grid = grid
        this.#metric = metric
        const floors: Vector2[] = []
        this.#eachCell((column, row) => {
            if(grid.floor(column, row)) floors.push(new Vector2(column, row))
        })
        const across = floors.map(floor => floor.x)
        const down = floors.map(floor => floor.y)
        this.#box = [Math.min(...across), Math.min(...down), Math.max(...across), Math.max(...down)]
        this.#eachCell((column, row) => this.#cell(column, row))
    }


    readonly #grid: ArenaGrid

    /** Is the picture read by the meters of the cells rather than a cell each? */
    readonly #metric: boolean

    /** The leftmost, upper, rightmost and lowest cells of floor. */
    readonly #box: readonly [number, number, number, number]

    #eachCell(add: (column: number, row: number) => void): void {
        const { left, top, columns, rows } = this.#grid
        for(let row = top; row < top + rows; row++){
            for(let column = left; column < left + columns; column++) add(column, row)
        }
    }

    #family(column: number, row: number): Family {
        const loop = this.#grid.loopAt(column, row)
        return loop > 0 && isConvex(this.#grid.corners[loop]) ? "middle" : "around"
    }

    /** What a quarter of a whole cell takes from the slanted block, none when no diagonal ends by it. */
    #slanted(column: number, row: number, across: Way, level: Way): Piece|null {
        const meeting = meetingOf(this.#grid, column, row, across, level)
        const found = meeting && meetingSource(meeting, this.#family(meeting.column, meeting.row))
        if(!found) return null
        const cell = found.plus(SLANTS_START)
        return { cell: () => cell, runs: [false, false] }
    }

    #cell(column: number, row: number): void {
        const grid = this.#grid
        if(grid.floor(column, row)){
            const wall: Neighbour = (dx, dy) => {
                const half = grid.half(column + dx, row + dy)
                if(!half) return !grid.floor(column + dx, row + dy)
                const [x, y] = [half[0] * 2 - 1, half[1] * 2 - 1]
                return dx !== 0 && dy !== 0 ? x === -dx && y === -dy : dx !== 0 ? x === -dx : y === -dy
            }
            this.#quarters(column, row, (across, level) => {
                const slanted = this.#slanted(column, row, across, level)
                if(slanted) return slanted
                const { kind, at } = floorCase(wall, across, level)
                const family = at ? this.#family(column + at[0], row + at[1]) : "around"
                const cell = (x: Way, y: Way): Vector2 => {
                    const key = `floor ${x} ${y} `
                    const list = SOURCES.get(`${key}${family} ${kind}`) ?? SOURCES.get(`${key}around ${kind}`)!
                    return this.#chosen(list, column, row, column + row)
                }
                return { cell, runs: floorRuns(kind) }
            })
            return
        }
        if(grid.half(column, row)){
            this.#halved(column, row)
            return
        }
        const floor: Neighbour = (dx, dy) => {
            const half = grid.half(column + dx, row + dy)
            if(!half) return grid.floor(column + dx, row + dy)
            const [x, y] = [half[0] * 2 - 1, half[1] * 2 - 1]
            return dx !== 0 && dy !== 0 ? x === dx && y === dy : dx !== 0 ? x === dx : y === dy
        }
        const family = this.#family(column, row)
        const cases = QUARTERS.map(([across, level]) => wallCase(floor, across, level))
        const slanted = QUARTERS.map(([across, level]) => this.#slanted(column, row, across, level))
        if(cases.every(each => each === "deep") && slanted.every(each => !each)){
            this.#deepCell(column, row, family)
            return
        }
        this.#quarters(column, row, (across, level) => {
            const quarter = QUARTERS.findIndex(([x, y]) => x === across && y === level)
            const shown = cases[quarter]
            return slanted[quarter]
                ?? { cell: () => this.#wall(column, row, family, shown), runs: wallRuns(shown) }
        })
    }

    /**
     * Lay a halved cell: the half of floor and the half of wall, each stretched between its two straight
     * sides and the line of the arena across the cell. Each end of it is cut from a cell of the slanted block
     * ending the same way.
     */
    #halved(column: number, row: number): void {
        const grid = this.#grid
        const wall = grid.half(column, row)!
        const [wx, wy] = wall
        const family = this.#family(column, row)
        const [left, right] = goingOn(grid, column, row).map((goes, end) => {
            return endSource(wall, end === 0 ? 0 : 1, goes, family).plus(SLANTS_START)
        })
        const slant = new Line(grid.slant(column, row))
        // THE ENDS OF THE DIAGONAL, THE ONE ON THE LEFT FIRST //
        const ends = diagonalEnds(wall)
        const point = ([x, y]: [number, number]): Vector2 => grid.point(column + x, row + y)
        const [first, last] = [slant.at(0), slant.at(1)]
        const cuts = [...new Set([0, 0.25, 0.5, 0.75, 1, ...slant.turns])].sort((a, b) => a - b)
        const corners: [number, number][] = [[1 - wx, 1 - wy], [wx, wy]]
        for(const corner of corners){
            const from = point(corner)
            const place = (share: number, along: number, picture: Vector2): Cut => {
                const chord = first.plus(last.minus(first).times(along))
                const base = from.plus(chord.minus(from).times(share))
                const at = base.plus(slant.at(along).minus(chord).times(share))
                const [u, v] = [0, 1].map(axis => {
                    const reached = ends[0][axis] + (ends[1][axis] - ends[0][axis]) * along
                    return corner[axis] + (reached - corner[axis]) * share
                })
                return { at, u: picture.x + u, v: picture.y + v }
            }
            for(let index = 0; index + 1 < cuts.length; index++){
                const [low, high] = [cuts[index], cuts[index + 1]]
                const picture = low + high < 1 ? left : right
                const at = (share: number, along: number): Cut => place(share, along, picture)
                this.#triangle([at(0, low), at(0.5, low), at(0.5, high)])
                this.#quad([at(0.5, low), at(1, low), at(1, high), at(0.5, high)])
            }
        }
    }

    #triangle(points: readonly Cut[]): void {
        const first = this.vertices.length / 4
        for(const { at, u, v } of points) this.vertices.push(at.x, at.y, u, v)
        this.indices.push(first, first + 1, first + 2)
    }

    /** The cell of the picture a quarter of a cell of wall takes for what it faces. */
    #wall(column: number, row: number, family: Family, shown: string): Vector2 {
        if(shown === "deep") return this.#deep(column, row, family)[0]
        const list = SOURCES.get(`wall ${family} ${shown}`) ?? SOURCES.get(`wall around ${shown}`)!
        // A CORNER OF THE FRAME BEFORE THOSE BY A WALL STICKING OUT, WHICH GO BY THE CLOSEST SIDE //
        if(shown.startsWith("corner")) return this.#chosen([outermost(list)], column, row, 0, list)
        const flat = shown.startsWith("side 0 ")
        if(flat || shown.endsWith(" 0")){
            // A SIDE REPEATS ALONG ITSELF //
            return this.#chosen(list, column, row, flat ? column : row)
        }
        return this.#chosen([this.#bySide(list, column, row)], column, row, 0, list)
    }

    /** Among the cells by walls sticking out of the frame, the one of the side of the floor the closest. */
    #bySide(list: readonly Vector2[], column: number, row: number): Vector2 {
        const [left, top, right, bottom] = this.#box
        const away = ({ x, y }: Vector2): number => {
            if(y === 1) return row - top
            if(y === 7) return bottom - row
            return x === 1 ? column - left : right - column
        }
        return list.reduce((best, cell) => away(cell) < away(best) ? cell : best)
    }

    /**
     * One cell of the picture among those showing a case: the one at the same place as the cell, so the
     * picture drawn as an arena shows itself, else each of those to take in turn.
     *
     * @param all - Every cell showing the case, when only some are to take.
     */
    #chosen(
        taken: readonly Vector2[], column: number, row: number, step: number, all: readonly Vector2[] = taken,
    ): Vector2 {
        const same = all.find(cell => cell.x === column + 1 && cell.y === row + 1)
        return same ?? taken[modulo(step, taken.length)]
    }

    /**
     * The deep cells of the picture a cell of wall with no floor around shows: one, by the closest floor in a
     * straight line, or two past a corner of the floor, along the diagonal.
     */
    #deep(column: number, row: number, family: Family): Vector2[] {
        if(family === "middle") return [DEEP_MIDDLE]
        const grid = this.#grid
        let best: Vector2|null = null
        let gap = Infinity
        for(const { way: [dx, dy], cell } of DEEP){
            for(let far = 1; far < gap && far <= Math.max(grid.columns, grid.rows); far++){
                if(!grid.floor(column + dx * far, row + dy * far)) continue
                best = cell
                gap = far
            }
        }
        if(best) return [best]
        const [left, top, right, bottom] = this.#box
        const across = Math.max(left - column, column - right, 0)
        const down = Math.max(top - row, row - bottom, 0)
        const level = DEEP[row < top ? 0 : 2].cell
        const upright = DEEP[column < left ? 3 : 1].cell
        if(down > across) return [level]
        if(across > down) return [upright]
        return across === 0 ? [level] : [level, upright]
    }

    #deepCell(column: number, row: number, family: Family): void {
        const found = this.#deep(column, row, family)
        if(found.length === 1){
            this.#quarters(column, row, () => ({ cell: () => found[0], runs: [true, true] }))
            return
        }
        // PAST A CORNER: THE HALF TOWARD EACH SIDE SHOWS IT, CUT FROM THE OUTER CORNER TO THE INNER ONE //
        const [left, top] = this.#box
        const [level, upright] = found
        const west = column < left
        const north = row < top
        const falling = west === north
        const halves: [Vector2, [number, number][]][] = falling
            ? [
                [north ? level : upright, [[0, 0], [1, 0], [1, 1]]],
                [north ? upright : level, [[0, 0], [1, 1], [0, 1]]],
            ]
            : [
                [north ? level : upright, [[0, 0], [1, 0], [0, 1]]],
                [north ? upright : level, [[1, 0], [1, 1], [0, 1]]],
            ]
        for(const [cell, corners] of halves){
            const first = this.vertices.length / 4
            for(const [x, y] of corners){
                const point = this.#grid.point(column + x, row + y)
                this.vertices.push(point.x, point.y, cell.x + x, cell.y + y)
            }
            this.indices.push(first, first + 1, first + 2)
        }
    }

    /** Lay a cell, bent between the four lines around it, each of its quarters cut from the cell it takes. */
    #quarters(column: number, row: number, source: (across: Way, level: Way) => Piece): void {
        const grid = this.#grid
        const upper = new Line(grid.side(column, row, false))
        const lower = new Line(grid.side(column, row + 1, false))
        const first = new Line(grid.side(column, row, true))
        const last = new Line(grid.side(column + 1, row, true))
        const [a, b, c, d] = [upper.at(0), upper.at(1), lower.at(0), lower.at(1)]
        // THE POINT OF THE ARENA A POINT OF THE CELL GOES TO: THE FOUR LINES BLENDED //
        const place = (u: number, v: number): Vector2 => {
            const between = upper.at(u).times(1 - v).plus(lower.at(u).times(v))
                .plus(first.at(v).times(1 - u)).plus(last.at(v).times(u))
            const corners = a.times((1 - u) * (1 - v)).plus(b.times(u * (1 - v)))
                .plus(c.times((1 - u) * v)).plus(d.times(u * v))
            return between.minus(corners)
        }
        let wide: Extent|null = null
        let high: Extent|null = null
        if(this.#metric){
            const start = grid.start(column, row)
            wide = { from: start.x, size: grid.width(column) }
            high = { from: start.y, size: grid.height(row) }
        }
        const across = cuts(upper, lower, wide ? meterShares(wide) : [])
        const down = cuts(first, last, high ? meterShares(high) : [])
        for(let y = 0; y + 1 < down.length; y++){
            for(let x = 0; x + 1 < across.length; x++){
                const [u0, u1, v0, v1] = [across[x], across[x + 1], down[y], down[y + 1]]
                const [middleU, middleV] = [(u0 + u1) / 2, (v0 + v1) / 2]
                const ways: [Way, Way] = [middleU < 0.5 ? -1 : 1, middleV < 0.5 ? -1 : 1]
                const { cell, runs } = source(...ways)
                const readU = (u: number): number => wide ? read(u, middleU, wide, runs[0]) : u
                const readV = (v: number): number => high ? read(v, middleV, high, runs[1]) : v
                const { x: left, y: top } = cell(
                    runs[0] && wide ? readU(middleU) < 0.5 ? -1 : 1 : ways[0],
                    runs[1] && high ? readV(middleV) < 0.5 ? -1 : 1 : ways[1],
                )
                this.#quad([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => {
                    return { at: place(u, v), u: left + readU(u), v: top + readV(v) }
                }))
            }
        }
    }

    /** Two triangles over four points, cut along the diagonal that turns neither over. */
    #quad(points: readonly Cut[]): void {
        const turn = ([i, j, k]: readonly number[]): number => {
            const [a, b, c] = [points[i].at, points[j].at, points[k].at]
            return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
        }
        const falling = [[0, 1, 2], [0, 2, 3]]
        const rising = [[0, 1, 3], [1, 2, 3]]
        const best = Math.min(...falling.map(turn)) >= Math.min(...rising.map(turn)) ? falling : rising
        const first = this.vertices.length / 4
        for(const { at, u, v } of points) this.vertices.push(at.x, at.y, u, v)
        for(const triangle of best) this.indices.push(...triangle.map(index => first + index))
    }
}

/** A mesh cut into pieces of so many vertices at most, each with its own indices: what a draw may take. */
export function splitMesh(mesh: WarpMesh, most: number): WarpMesh[] {
    const { vertices, indices } = mesh
    if(vertices.length / 4 <= most) return [mesh]
    const pieces: WarpMesh[] = []
    let own: number[] = []
    let drawn: number[] = []
    let places = new Map<number, number>()
    for(let start = 0; start < indices.length; start += 3){
        const corners = indices.slice(start, start + 3)
        if(places.size + corners.filter(index => !places.has(index)).length > most){
            pieces.push({ vertices: own, indices: drawn })
            own = []
            drawn = []
            places = new Map()
        }
        for(const index of corners){
            let place = places.get(index)
            if(place === undefined){
                places.set(index, place = places.size)
                own.push(...vertices.slice(index * 4, index * 4 + 4))
            }
            drawn.push(place)
        }
    }
    pieces.push({ vertices: own, indices: drawn })
    return pieces
}

/**
 * The cell of the picture a meter of wall far around an arena shows, past the cells of its grid: the deep one
 * of the side of its box it lies the farthest past.
 */
export function outsideCell(width: number, height: number, column: number, row: number): Vector2 {
    const across = Math.max(-1 - column, column - width, 0)
    const down = Math.max(-1 - row, row - height, 0)
    if(across > down) return DEEP[column < 0 ? 3 : 1].cell
    return DEEP[row < height / 2 ? 0 : 2].cell
}

/**
 * What an arena shows: each cell of its grid cut from its picture, bent as the grid is.
 *
 * @param metric - Read the picture by the meters of the cells, as a fitted grid needs: what repeats keeps its
 * pace across thin cells, and edges keep their scale, rather than each cell showing a whole one.
 */
export function warpMesh(grid: ArenaGrid, metric = false): WarpMesh {
    const { vertices, indices } = new Painting(grid, metric)
    return { vertices, indices }
}
