import { Vector2 } from "../../sim/base/Vector2"
import type { ArenaShape } from "../../sim/arena/ArenaShape"
import { balanceRhombi, marksOf, rulersOf, sharpMarks } from "./arenaRuler"
import type { Fitting, Ruler, Rulers } from "./arenaRuler"
import { bevelled } from "./arenaBevel"
import { exactOf, exactSteps, rhombusOf } from "./arenaExact"
import { anchored, stepsOf } from "./arenaSteps"
import type { Meant, Step } from "./arenaSteps"
import { Track } from "./arenaTrack"
import { cornersOf, isInside, modulo, portionsOf, Trace } from "./arenaWalk"
import type { Walked } from "./arenaWalk"

/** How many cells lie around the loops of a grid at least, past how far its points have to move. */
const MARGIN = 3

/** How many times the move of the points of the loops is spread to the others before they settle. */
const SPREAD_PASSES = 30

/** How many times the points are then drawn toward cells of their size. */
const SETTLE_PASSES = 30

/** How many times in the grid only built to find where the holes of an arena lie. */
const LOCATING_PASSES = 60

/** How many times in a grid only built to choose between sets of lines. */
const CHOICE_PASSES = 15

/** How far past the mean of what draws it a point goes at each pass, so fewer passes settle it. */
const SETTLE_PACE = 2.4

/** How long the sides of a hole are cut at most before they are looked for in the grid. */
const HOLE_STEP = 0.5

/** How far from a point of the grid the corner of a hole may be found and be put on it. */
const HOLE_SLACK = 0.35

/** How long a floor cell may be, in meters, before it calls for a line. */
const LONG_CELL = 1.25

/** How short before it counts as squashed. */
const SQUASHED_CELL = 0.6

/** How much a batch of lines must lower the score to be kept. */
const GAIN = 0.01

/** How many batches of lines are added at most, and how many lines one holds at most. */
const LINE_ROUNDS = 4
const BATCH = 6

/** How close along an axis two lines of a batch may not be. */
const SPACING = 2

/** The share of the worst need under which a line is left out of a batch. */
const LEAST_NEED = 0.2

/** The lines added to a grid, each as the column or row, before any was added, that it splits. */
export interface Lines {
    readonly x: readonly number[]
    readonly y: readonly number[]
}

const NO_LINES: Lines = { x: [], y: [] }

/** How the grid of an arena is built, past walking its loops. */
export interface GridOptions {
    /** Add lines where cells of floor stretch, none by default; a fitted grid always does. */
    readonly lines?: boolean

    /** Lay lines on the sides of the shape and aim at cells as wide as those leave, not done by default. */
    readonly fitting?: Fitting

    /**
     * Let cells be halved by diagonals, along the sides at 45 degrees and across the corners the arena does
     * not turn sharply amid; not done by default.
     */
    readonly diagonals?: boolean
}

/** The pushes each point of a grid gets in a pass, summed, and how many. */
interface Pushes {
    readonly x: Float64Array
    readonly y: Float64Array
    readonly count: Int32Array
}

/** Where a column or row stood before lines were added. */
function original(place: number, cuts: readonly number[]): number {
    if(cuts.length === 0) return place
    const grown = (line: number): number => line + cuts.filter(cut => line > cut).length
    let line = place - cuts.length - 1
    while(grown(line + 1) <= place) line++
    return line + (place - grown(line)) / (grown(line + 1) - grown(line))
}

/** How many meters the cell of the rulers holding a place is meant. */
function sizeAt(ruler: Ruler, place: number): number {
    const line = Math.floor(place + 1e-9)
    return ruler.toMeters(line + 1) - ruler.toMeters(line)
}

/**
 * A grid of cells, stuck on the shape of an arena then bent to it: its loops run along those of the arena,
 * its cells are floor or wall, and each of its points has a place in the arena. A cell is meant a meter wide
 * and high, or as the rulers of a fitted grid tell.
 */
export class ArenaGrid {


    /** The column of its leftmost cells. */
    public readonly left: number

    /** The row of its upper cells. */
    public readonly top: number

    /** How many cells wide it is. */
    public readonly columns: number

    /** How many cells high. */
    public readonly rows: number

    /** The corners each of its loops turns at, the outline first. */
    public readonly corners: readonly (readonly Vector2[])[]

    /**
     * @param loops - The loops of the arena, cut into their portions, the outline first.
     * @param rulers - Where its lines are meant, a meter apart without them.
     * @param lines - The lines added to it.
     * @param loose - Free the points of the straight sides, as to judge the lines to add to a grid of meters.
     * @param diagonals - Cut corners of its loops by diagonals, halving the cells these cross.
     * @param passes - How many times its points settle; with none, only its cells are laid, to check that
     * its loops hold together.
     * @throws {@link Error} When no grid keeps the loops apart.
     */
    constructor(
        loops: readonly Walked[], rulers: Rulers|null = null, lines: Lines = NO_LINES, loose = false,
        diagonals = false, passes = SETTLE_PASSES,
    ){
        const grow = (place: number, cuts: readonly number[]): number => {
            return place + cuts.filter(cut => place > cut).length
        }
        this.corners = cornersOf(loops).map(list => {
            return list.map(({ x, y }) => new Vector2(grow(x, lines.x), grow(y, lines.y)))
        })
        const startOfColumn = (column: number): number => {
            const place = original(column, lines.x)
            return rulers ? rulers.x.toMeters(place) : place
        }
        const startOfRow = (row: number): number => {
            const place = original(row, lines.y)
            return rulers ? rulers.y.toMeters(place) : place
        }
        // POINTS OF STRAIGHT SIDES HELD WHERE MEANT, BUT THOSE OF A GRID OF METERS LINES WERE ADDED TO //
        let meant: Meant|null = null
        if(rulers) meant = (column, row) => new Vector2(startOfColumn(column), startOfRow(row))
        else if(!loose && lines.x.length + lines.y.length === 0){
            meant = (column, row) => new Vector2(column, row)
        }
        this.#ruled = rulers !== null
        this.#traces = loops.map(loop => loop.trace)
        this.#tracks = this.#traces.map(trace => new Track(trace))
        this.#steps = loops.map((loop, index) => {
            if(loop.exact) return exactSteps(loop.trace, loop.exact, this.corners[index], meant)
            const steps = stepsOf(loop, this.corners[index])
            return meant ? anchored(steps, loop.trace, meant) : steps
        })
        const exact = loops.map(loop => !!loop.exact)
        if(diagonals) this.#steps = bevelled(this.#traces, this.#steps, exact)
        if(exact.includes(true)) checkPoints(this.#steps)
        // THE CELLS, AROUND THE CORNERS AS FAR AS THE POINTS HAVE TO MOVE //
        let moved = 0
        this.#steps.forEach((steps, loop) => {
            for(const { column, row, along } of steps){
                const from = meant && rulers ? meant(column, row) : new Vector2(column, row)
                moved = Math.max(moved, this.#traces[loop].worldAt(along).distance(from))
            }
        })
        const margin = MARGIN + Math.ceil(moved)
        const all = this.corners.flat()
        this.left = Math.min(...all.map(corner => corner.x)) - margin
        this.top = Math.min(...all.map(corner => corner.y)) - margin
        this.columns = Math.max(...all.map(corner => corner.x)) + margin - this.left
        this.rows = Math.max(...all.map(corner => corner.y)) + margin - this.top
        this.#cells = this.#filled()
        // ITS POINTS, THOSE OF THE LOOPS ON THE LOOPS OF THE ARENA //
        const width = this.columns + 1
        const count = width * (this.rows + 1)
        this.#startX = Float64Array.from({ length: width }, (_, column) => startOfColumn(this.left + column))
        this.#startY = Float64Array.from({ length: this.rows + 1 }, (_, row) => startOfRow(this.top + row))
        // A LINE ADDED GIVES ROOM: BOTH HALVES OF WHAT IT SPLITS ARE MEANT AS WIDE AS IT WAS //
        this.#widths = Float64Array.from({ length: this.columns }, (_, column) => {
            return rulers ? sizeAt(rulers.x, original(this.left + column, lines.x)) : 1
        })
        this.#heights = Float64Array.from({ length: this.rows }, (_, row) => {
            return rulers ? sizeAt(rulers.y, original(this.top + row, lines.y)) : 1
        })
        this.#x = Float64Array.from({ length: count }, (_, vertex) => this.#startX[vertex % width])
        this.#y = Float64Array.from({ length: count }, (_, vertex) => this.#startY[(vertex / width) | 0])
        this.#loop = new Int32Array(count).fill(-1)
        this.#step = new Int32Array(count)
        this.#steps.forEach((steps, loop) => steps.forEach((step, index) => {
            const vertex = this.#vertex(step.column, step.row)
            this.#loop[vertex] = loop
            this.#step[vertex] = index
            const point = this.#traces[loop].worldAt(step.along)
            this.#x[vertex] = point.x
            this.#y[vertex] = point.y
            const next = steps[(index + 1) % steps.length]
            if(next.column !== step.column && next.row !== step.row){
                const cell = this.#cellOf(Math.min(step.column, next.column), Math.min(step.row, next.row))
                this.#slants.set(cell, { loop, index })
                return
            }
            const upright = next.column === step.column
            const reversed = next.column < step.column || next.row < step.row
            const start = reversed ? next : step
            const key = this.#vertex(start.column, start.row) * 2 + (upright ? 1 : 0)
            this.#sides.set(key, { loop, index, reversed })
        }))
        this.#weight = this.#weights()
        this.#shaped = this.#shapedCells()
        this.#wanted = this.#wantedLengths()
        if(passes === 0) return
        this.#spread()
        const pushes: Pushes = {
            x: new Float64Array(count), y: new Float64Array(count), count: new Int32Array(count),
        }
        for(let pass = 0; pass < passes; pass++) this.#settle(pushes)
    }


    /** Is a cell floor? None past the grid is. */
    public floor(column: number, row: number): boolean {
        return this.loopAt(column, row) === -1
    }

    /** The loop a cell of wall lies behind, the outline for any past the grid; -1 for floor. */
    public loopAt(column: number, row: number): number {
        const [x, y] = [column - this.left, row - this.top]
        if(x < 0 || y < 0 || x >= this.columns || y >= this.rows) return 0
        return this.#cells[y * this.columns + x]
    }

    /**
     * The corner of a cell the wall takes, as 0 or 1 across then down, when a diagonal halves it between
     * floor and wall; none for a whole cell.
     */
    public half(column: number, row: number): readonly [number, number]|null {
        const [x, y] = [column - this.left, row - this.top]
        if(x < 0 || y < 0 || x >= this.columns || y >= this.rows) return null
        return this.#halves.get(y * this.columns + x) ?? null
    }

    /** The line of the arena across a halved cell, from its point on the left to its point on the right. */
    public slant(column: number, row: number): Vector2[] {
        const { loop, index } = this.#slants.get(this.#cellOf(column, row))!
        const steps = this.#steps[loop]
        const trace = this.#traces[loop]
        const from = steps[index].along
        const next = steps[(index + 1) % steps.length]
        const path = trace.path("world", from, from + modulo(next.along - from, trace.length))
        return next.column < steps[index].column ? path.reverse() : path
    }

    /** Where a point of the grid stands in the arena. */
    public point(column: number, row: number): Vector2 {
        const vertex = this.#vertex(column, row)
        return new Vector2(this.#x[vertex], this.#y[vertex])
    }

    /** Where a point of the grid is meant, before the grid is bent, in meters. */
    public start(column: number, row: number): Vector2 {
        return new Vector2(this.#startX[column - this.left], this.#startY[row - this.top])
    }

    /** How many meters wide the cells of a column are meant. */
    public width(column: number): number {
        return this.#widths[column - this.left]
    }

    /** How many meters high those of a row are. */
    public height(row: number): number {
        return this.#heights[row - this.top]
    }

    /**
     * The line of the arena the side of a cell follows, from a point of the grid to the next one, to its
     * right or, when upright, under it: along a loop, every corner the loop takes between the two.
     */
    public side(column: number, row: number, upright: boolean): Vector2[] {
        const found = this.#sides.get(this.#vertex(column, row) * 2 + (upright ? 1 : 0))
        if(!found){
            return [this.point(column, row), this.point(column + (upright ? 0 : 1), row + (upright ? 1 : 0))]
        }
        const { loop, index, reversed } = found
        const steps = this.#steps[loop]
        const trace = this.#traces[loop]
        const from = steps[index].along
        const to = from + modulo(steps[(index + 1) % steps.length].along - from, trace.length)
        const path = trace.path("world", from, to)
        return reversed ? path.reverse() : path
    }

    /** Where a point of the arena lies in the coordinates of the grid, itself when no cell holds it. */
    public locate(point: Vector2): Vector2 {
        const width = this.columns + 1
        const x = this.#x
        const y = this.#y
        const boxes = this.#boxes ??= this.#boxed()
        for(let row = 0; row < this.rows; row++){
            for(let column = 0; column < this.columns; column++){
                const box = (row * this.columns + column) * 4
                if(point.x < boxes[box] || point.x > boxes[box + 1]) continue
                if(point.y < boxes[box + 2] || point.y > boxes[box + 3]) continue
                const a = row * width + column
                const b = a + 1
                const c = a + width + 1
                const d = a + width
                for(const half of [0, 1]){
                    const vertices = half === 0 ? [a, b, c] : [a, c, d]
                    const [first, second, third] = vertices.map(vertex => new Vector2(x[vertex], y[vertex]))
                    const area = turn(first, second, third)
                    if(Math.abs(area) < 1e-9) continue
                    const toSecond = turn(first, point, third) / area
                    const toThird = turn(first, second, point) / area
                    if(toSecond < -1e-9 || toThird < -1e-9 || toSecond + toThird > 1 + 1e-9) continue
                    const [i, j, k] = HALVES[half]
                    return new Vector2(
                        this.left + column + i[0] + toSecond * (j[0] - i[0]) + toThird * (k[0] - i[0]),
                        this.top + row + i[1] + toSecond * (j[1] - i[1]) + toThird * (k[1] - i[1]),
                    )
                }
            }
        }
        return point
    }


    readonly #traces: readonly Trace[]
    readonly #tracks: readonly Track[]
    readonly #steps: Step[][]
    readonly #cells: readonly number[]

    /** Do rulers tell where its lines are meant? */
    readonly #ruled: boolean

    /** Where the points stand. */
    readonly #x: Float64Array
    readonly #y: Float64Array

    /** Where each column and row of points is meant. */
    readonly #startX: Float64Array
    readonly #startY: Float64Array

    /** How wide the cells of each column are meant, and how high those of each row. */
    readonly #widths: Float64Array
    readonly #heights: Float64Array

    /** The loop each point of one lies on, -1 for none, and its step there. */
    readonly #loop: Int32Array
    readonly #step: Int32Array

    /** 0 for a point that never moves: on the border or held, else 1. */
    readonly #weight: Float64Array

    /** 1 for the first point of a cell whose area is kept: one of its corners is free. */
    readonly #shaped: Uint8Array

    /** How long each side of a cell is to be, two a point: to its right, then under it. */
    readonly #wanted: Float64Array

    /** The step each side of a loop starts from, and whether it goes up or left from there. */
    readonly #sides = new Map<number, { loop: number, index: number, reversed: boolean }>()

    /** The cells halved, by place among the cells, each with the corner the wall takes. */
    readonly #halves = new Map<number, readonly [number, number]>()

    /** The step the diagonal across a halved cell starts from. */
    readonly #slants = new Map<number, { loop: number, index: number }>()

    #cellOf(column: number, row: number): number {
        return (row - this.top) * this.columns + column - this.left
    }

    /** The box of each cell, a little wider, as `left, right, top, bottom`; found when first asked. */
    #boxes: Float64Array|null = null

    #boxed(): Float64Array {
        const width = this.columns + 1
        const x = this.#x
        const y = this.#y
        const boxes = new Float64Array(this.columns * this.rows * 4)
        for(let row = 0; row < this.rows; row++){
            for(let column = 0; column < this.columns; column++){
                const a = row * width + column
                const b = a + 1
                const c = a + width + 1
                const d = a + width
                const box = (row * this.columns + column) * 4
                boxes[box] = Math.min(x[a], x[b], x[c], x[d]) - 1e-6
                boxes[box + 1] = Math.max(x[a], x[b], x[c], x[d]) + 1e-6
                boxes[box + 2] = Math.min(y[a], y[b], y[c], y[d]) - 1e-6
                boxes[box + 3] = Math.max(y[a], y[b], y[c], y[d]) + 1e-6
            }
        }
        return boxes
    }

    #vertex(column: number, row: number): number {
        return (row - this.top) * (this.columns + 1) + column - this.left
    }

    #filled(): number[] {
        const lines = this.#steps.map(steps => steps.map(({ column, row }) => new Vector2(column, row)))
        const turns = lines.map(points => points.filter((point, index) => {
            const before = points[(index + points.length - 1) % points.length]
            const after = points[(index + 1) % points.length]
            return (point.x - before.x) * (after.y - point.y) !== (point.y - before.y) * (after.x - point.x)
        }))
        const [outline, ...holes] = turns
        holes.forEach((hole, index) => {
            const out = holes.some((other, place) => place !== index && isInside(hole[0], other))
            if(!isInside(hole[0], outline) || out){
                throw new Error(`A hole of the grid is not within its floor, at ${hole[0]}.`)
            }
        })
        const cells: number[] = []
        for(let row = this.top; row < this.top + this.rows; row++){
            for(let column = this.left; column < this.left + this.columns; column++){
                const middle = new Vector2(column + 0.5, row + 0.5)
                const hole = holes.findIndex(corners => isInside(middle, corners))
                if(hole >= 0) cells.push(hole + 1)
                else cells.push(isInside(middle, outline) ? -1 : 0)
            }
        }
        // THE CELLS A DIAGONAL CROSSES, HALF OF THEM WALL //
        lines.forEach((points, loop) => points.forEach((from, index) => {
            const to = points[(index + 1) % points.length]
            if(from.x === to.x || from.y === to.y) return
            const [column, row] = [Math.min(from.x, to.x), Math.min(from.y, to.y)]
            const middle = new Vector2(column + 0.5, row + 0.5)
            // ONE OF THE TWO CORNERS OFF THE DIAGONAL, AND THE SIDE OF THE LOOP IT IS ON //
            const corner = new Vector2(from.x, to.y)
            const within = isInside(middle.plus(corner.minus(middle).times(0.5)), points)
            const walled = loop === 0 ? !within : within
            const wall = walled ? corner : new Vector2(to.x, from.y)
            const cell = this.#cellOf(column, row)
            if(this.#halves.has(cell)) throw new Error(`Two diagonals cross a cell, at ${column}, ${row}.`)
            cells[cell] = loop
            this.#halves.set(cell, [wall.x - column, wall.y - row])
        }))
        return cells
    }

    #isBorder(vertex: number): boolean {
        const width = this.columns + 1
        const column = vertex % width
        const row = (vertex / width) | 0
        return column === 0 || row === 0 || column === this.columns || row === this.rows
    }

    #weights(): Float64Array {
        return Float64Array.from({ length: this.#x.length }, (_, vertex) => {
            if(this.#isBorder(vertex)) return 0
            const loop = this.#loop[vertex]
            return loop >= 0 && this.#steps[loop][this.#step[vertex]].held ? 0 : 1
        })
    }

    #shapedCells(): Uint8Array {
        const width = this.columns + 1
        const shaped = new Uint8Array(this.#x.length)
        for(let row = 0; row < this.rows; row++){
            for(let column = 0; column < this.columns; column++){
                const vertex = row * width + column
                const free = [0, 1, width + 1, width].some(offset => {
                    return this.#loop[vertex + offset] < 0 && !this.#isBorder(vertex + offset)
                })
                shaped[vertex] = free ? 1 : 0
            }
        }
        return shaped
    }

    /** The size of the cells, but sides between two points of loops that do not follow each other. */
    #wantedLengths(): Float64Array {
        const width = this.columns + 1
        const count = this.#x.length
        const wanted = new Float64Array(count * 2)
        for(let vertex = 0; vertex < count; vertex++){
            const column = vertex % width
            const row = (vertex / width) | 0
            for(let upright = 0; upright < 2; upright++){
                if(upright ? row === this.rows : column === this.columns) continue
                const key = vertex * 2 + upright
                const other = vertex + (upright ? width : 1)
                if(this.#loop[vertex] < 0 || this.#loop[other] < 0 || this.#sides.has(key)){
                    wanted[key] = upright ? this.#heights[row] : this.#widths[column]
                    continue
                }
                // THOSE KEEP THE LENGTH THEY START WITH //
                const dx = this.#x[other] - this.#x[vertex]
                const dy = this.#y[other] - this.#y[vertex]
                wanted[key] = Math.sqrt(dx * dx + dy * dy)
            }
        }
        return wanted
    }

    /**
     * Give each free point the mean of the moves of the four around it, until they agree, going past that
     * mean at each pass so they agree in far fewer.
     */
    #spread(): void {
        const width = this.columns + 1
        const count = this.#x.length
        const movesX = new Float64Array(count)
        const movesY = new Float64Array(count)
        const free: number[] = []
        for(let vertex = 0; vertex < count; vertex++){
            movesX[vertex] = this.#x[vertex] - this.#startX[vertex % width]
            movesY[vertex] = this.#y[vertex] - this.#startY[(vertex / width) | 0]
            if(this.#loop[vertex] < 0 && !this.#isBorder(vertex)) free.push(vertex)
        }
        const past = 2 / (1 + Math.sin(Math.PI / Math.max(this.columns, this.rows)))
        for(let pass = 0; pass < SPREAD_PASSES; pass++){
            for(const v of free){
                const meanX = (movesX[v - 1] + movesX[v + 1] + movesX[v - width] + movesX[v + width]) * 0.25
                const meanY = (movesY[v - 1] + movesY[v + 1] + movesY[v - width] + movesY[v + width]) * 0.25
                movesX[v] += (meanX - movesX[v]) * past
                movesY[v] += (meanY - movesY[v]) * past
            }
        }
        for(const v of free){
            this.#x[v] += movesX[v]
            this.#y[v] += movesY[v]
        }
    }

    /** Move each point a little toward cells of their size, none turned over. */
    #settle(pushes: Pushes): void {
        const width = this.columns + 1
        const count = this.#x.length
        const x = this.#x
        const y = this.#y
        const weight = this.#weight
        pushes.x.fill(0)
        pushes.y.fill(0)
        pushes.count.fill(0)
        for(let row = 0; row <= this.rows; row++){
            for(let column = 0; column <= this.columns; column++){
                const v = row * width + column
                // SIDES OF THEIR LENGTH //
                for(let upright = 0; upright < 2; upright++){
                    if(upright ? row === this.rows : column === this.columns) continue
                    const other = v + (upright ? width : 1)
                    const one = weight[v]
                    const two = weight[other]
                    if(one + two === 0) continue
                    const sideX = x[other] - x[v]
                    const sideY = y[other] - y[v]
                    const length = Math.sqrt(sideX * sideX + sideY * sideY)
                    if(length < 1e-9) continue
                    const stretch = (length - this.#wanted[v * 2 + upright]) / length
                    const near = stretch * (one / (one + two))
                    const far = stretch * (-two / (one + two))
                    pushes.x[v] += sideX * near
                    pushes.y[v] += sideY * near
                    pushes.count[v]++
                    pushes.x[other] += sideX * far
                    pushes.y[other] += sideY * far
                    pushes.count[other]++
                }
                // CELLS OF THEIR AREA, BUT THOSE THE LOOPS HOLD ALL OF //
                if(column === this.columns || row === this.rows || this.#shaped[v] === 0) continue
                const a = v
                const b = v + 1
                const c = v + width + 1
                const d = v + width
                const ax = (y[b] - y[d]) / 2
                const ay = (x[d] - x[b]) / 2
                const bx = (y[c] - y[a]) / 2
                const by = (x[a] - x[c]) / 2
                const cx = (y[d] - y[b]) / 2
                const cy = (x[b] - x[d]) / 2
                const dx = (y[a] - y[c]) / 2
                const dy = (x[c] - x[a]) / 2
                const total = weight[a] * (ax * ax + ay * ay) + weight[b] * (bx * bx + by * by)
                    + weight[c] * (cx * cx + cy * cy) + weight[d] * (dx * dx + dy * dy)
                if(total < 1e-9) continue
                const area = (this.#turnOf(a, b, c) + this.#turnOf(a, c, d)) / 2
                const share = (this.#widths[column] * this.#heights[row] - area) / total
                pushes.x[a] += ax * share * weight[a]
                pushes.y[a] += ay * share * weight[a]
                pushes.x[b] += bx * share * weight[b]
                pushes.y[b] += by * share * weight[b]
                pushes.x[c] += cx * share * weight[c]
                pushes.y[c] += cy * share * weight[c]
                pushes.x[d] += dx * share * weight[d]
                pushes.y[d] += dy * share * weight[d]
                pushes.count[a]++
                pushes.count[b]++
                pushes.count[c]++
                pushes.count[d]++
            }
        }
        for(let v = 0; v < count; v++){
            if(weight[v] === 0) continue
            const scale = pushes.count[v] === 0 ? 0 : SETTLE_PACE / pushes.count[v]
            let moveX = pushes.x[v] * scale
            let moveY = pushes.y[v] * scale
            if(this.#loop[v] < 0){
                // A FREE POINT ALSO TOWARD THE MIDDLE OF ITS NEIGHBOURS, AS FAR AS THEIR SIZES PUT IT //
                moveX += this.#smoothed(x, this.#startX, v, v % width)
                moveY += this.#smoothed(y, this.#startY, v, (v / width) | 0)
            }
            this.#move(v, moveX, moveY)
        }
    }

    /** The pull of a free point toward where its neighbours put it, along an axis. */
    #smoothed(at: Float64Array, start: Float64Array, v: number, line: number): number {
        const width = this.columns + 1
        const mean = (at[v - 1] + at[v + 1] + at[v - width] + at[v + width]) * 0.25
        // LINES MEANT UNEVENLY APART PUT IT OFF THE MIDDLE OF THE TWO ACROSS ITS AXIS //
        const uneven = this.#ruled ? (2 * start[line] - start[line - 1] - start[line + 1]) * 0.25 : 0
        return (mean + uneven - at[v]) * 0.15
    }

    /** Move a point, along its loop if it is on one, less when that would turn a cell over. */
    #move(vertex: number, moveX: number, moveY: number): void {
        const fromX = this.#x[vertex]
        const fromY = this.#y[vertex]
        const loop = this.#loop[vertex]
        let step: Step|null = null
        let track: Track|null = null
        let start = 0
        let aimed = 0
        if(loop >= 0){
            const steps = this.#steps[loop]
            const index = this.#step[vertex]
            track = this.#tracks[loop]
            step = steps[index]
            const before = steps[index === 0 ? steps.length - 1 : index - 1]
            const after = steps[index + 1 === steps.length ? 0 : index + 1]
            const back = modulo(step.along - before.along, track.length)
            const ahead = modulo(after.along - step.along, track.length)
            // NEVER CLOSER TO A NEIGHBOUR THAN A FIFTH OF THE WAY TO IT //
            start = step.along
            aimed = track.closest(fromX + moveX, fromY + moveY, start - back * 0.8, start + ahead * 0.8)
        }
        // THE CELLS BEFORE THE MOVE ARE ONLY LOOKED AT WHEN ONE IS TURNED OVER AFTER IT //
        let limit: number|null = null
        for(let share = 1; share >= 0.25; share /= 2){
            let toX = fromX + moveX * share
            let toY = fromY + moveY * share
            if(track){
                track.at(start + (aimed - start) * share)
                toX = track.x
                toY = track.y
            }
            this.#x[vertex] = toX
            this.#y[vertex] = toY
            const after = this.#worst(vertex)
            let kept = after >= -1e-9
            if(!kept){
                if(limit === null){
                    this.#x[vertex] = fromX
                    this.#y[vertex] = fromY
                    limit = Math.min(this.#worst(vertex), 0) - 1e-9
                    this.#x[vertex] = toX
                    this.#y[vertex] = toY
                }
                kept = after >= limit
            }
            if(kept){
                if(step) step.along = start + (aimed - start) * share
                return
            }
        }
        this.#x[vertex] = fromX
        this.#y[vertex] = fromY
    }

    /** The least turn of the corners of the cells around a point: negative where one is turned over. */
    #worst(vertex: number): number {
        const width = this.columns + 1
        const column = vertex % width
        const row = (vertex / width) | 0
        let worst = Infinity
        for(let j = row - 1; j <= row; j++){
            if(j < 0 || j >= this.rows) continue
            for(let i = column - 1; i <= column; i++){
                if(i < 0 || i >= this.columns) continue
                const a = j * width + i
                const b = a + 1
                const c = a + width + 1
                const d = a + width
                const first = this.#turnOf(d, a, b)
                const second = this.#turnOf(a, b, c)
                const third = this.#turnOf(b, c, d)
                const fourth = this.#turnOf(c, d, a)
                if(first < worst) worst = first
                if(second < worst) worst = second
                if(third < worst) worst = third
                if(fourth < worst) worst = fourth
            }
        }
        return worst
    }

    #turnOf(a: number, b: number, c: number): number {
        const x = this.#x
        const y = this.#y
        return (x[b] - x[a]) * (y[c] - y[a]) - (y[b] - y[a]) * (x[c] - x[a])
    }
}

/** The two triangles a cell is looked into by. */
const HALVES = [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]] as const

/** Twice the area of a triangle, positive when it turns clockwise on screen. */
function turn(a: Vector2, b: Vector2, c: Vector2): number {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

/**
 * The loops of an arena to walk: the outline first, then its holes, each looked at where the grid of the
 * outline shows it, so a hole of an outline the grid turns is turned with it.
 */
function loopsOf(shape: ArenaShape, rulers: Rulers|null, diagonals: boolean): Walked[] {
    const [outline, ...holes] = shape.loops
    const walked = (trace: Trace, slack: number): Walked => {
        const exact = diagonals ? exactOf(trace, slack) : null
        return { trace, portions: portionsOf(trace, diagonals), diagonals, exact }
    }
    const held = (loops: Walked[]): Walked[] => {
        if(!loops.some(loop => loop.exact)) return loops
        try {
            new ArenaGrid(loops, rulers, NO_LINES, false, diagonals, 0)
            return loops
        } catch{
            return loops.map(loop => ({ ...loop, exact: null }))
        }
    }
    const placed = outline.map(({ x, y }) => {
        return rulers ? new Vector2(rulers.x.toGrid(x), rulers.y.toGrid(y)) : new Vector2(x, y)
    })
    const [around] = held([walked(new Trace(outline, placed), 1e-6)])
    if(holes.length === 0) return [around]
    const first = new ArenaGrid([around], rulers, NO_LINES, false, diagonals, LOCATING_PASSES)
    const inner = holes.map(hole => {
        const points = hole.flatMap((from, index) => {
            const move = hole[(index + 1) % hole.length].minus(from)
            const pieces = Math.max(1, Math.ceil(move.length / HOLE_STEP))
            return Array.from({ length: pieces }, (_, piece) => from.plus(move.times(piece / pieces)))
        })
        // A RHOMBUS STANDS ON THE LINES OF ITS TIPS RATHER THAN WHERE THE GRID OF THE OUTLINE SHOWS IT //
        const own = diagonals && rulers && rhombusOf(hole) ? rulers : null
        const found = points.map(point => {
            return own ? new Vector2(own.x.toGrid(point.x), own.y.toGrid(point.y)) : first.locate(point)
        })
        return walked(new Trace(points, found), HOLE_SLACK)
    })
    return held([around, ...inner])
}

/** Refuse loops of the grid going twice through a point. */
function checkPoints(loops: readonly (readonly Step[])[]): void {
    const found = new Set<string>()
    for(const { column, row } of loops.flat()){
        const point = `${column},${row}`
        if(found.has(point)) throw new Error(`Two sides of the grid meet, at ${point}.`)
        found.add(point)
    }
}

/** A line a grid calls for: where, and how much the cells it would split are too long. */
interface Need {
    readonly axis: "x"|"y"

    /** The column or row, before any line was added, it would split. */
    readonly cut: number

    readonly weight: number
}

/** A grid with lines, and how badly its floor cells miss their length. */
interface Judged {
    readonly grid: ArenaGrid
    readonly lines: Lines
    readonly score: number

    /** The lines it calls for, the most called for first. */
    readonly needs: readonly Need[]
}

/** The lengths across and down of the floor of a cell, a diagonal counted as a side of it; none for wall. */
function floorLengths(grid: ArenaGrid, column: number, row: number): [number[], number[]]|null {
    const half = grid.half(column, row)
    if(!half && !grid.floor(column, row)) return null
    const at = (x: number, y: number): Vector2 => grid.point(column + x, row + y)
    if(!half){
        const [a, b, c, d] = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]
        return [[a.distance(b), d.distance(c)], [b.distance(c), a.distance(d)]]
    }
    const [x, y] = [1 - half[0], 1 - half[1]]
    const chord = at(half[0], y).distance(at(x, half[1])) / Math.SQRT2
    return [[at(0, y).distance(at(1, y)), chord], [at(x, 0).distance(at(x, 1)), chord]]
}

function judged(grid: ArenaGrid, lines: Lines): Judged {
    const needs = new Map<string, Need>()
    let score = 0
    for(let row = grid.top; row < grid.top + grid.rows; row++){
        for(let column = grid.left; column < grid.left + grid.columns; column++){
            const lengths = floorLengths(grid, column, row)
            if(!lengths) continue
            const [across, down] = lengths
            // A CELL IS SQUASHED AGAINST ITS SIZE WHEN MEANT THINNER THAN A METER //
            const wide = Math.min(1, grid.width(column))
            const high = Math.min(1, grid.height(row))
            const shares = [...across.map(length => length / wide), ...down.map(length => length / high)]
            score += Math.max(0, SQUASHED_CELL - Math.min(...shares)) ** 2
            for(const [axis, place, length] of [
                ["x", column, Math.max(...across)], ["y", row, Math.max(...down)],
            ] as const){
                if(length <= LONG_CELL) continue
                score += (length - LONG_CELL) ** 2
                // THE LINE BEFORE ANY WAS ADDED THAT THE CELL COMES FROM //
                let cut = place - 40
                while(cut + 1 + lines[axis].filter(other => cut + 1 > other).length <= place) cut++
                const key = `${axis}:${cut}`
                const weight = (needs.get(key)?.weight ?? 0) + (length - LONG_CELL) ** 2
                needs.set(key, { axis, cut, weight })
            }
        }
    }
    return { grid, lines, score, needs: [...needs.values()].sort((one, other) => other.weight - one.weight) }
}

/** A mirror across the middle of an arena: the axis it flips, and twice where it stands along it. */
interface Mirror {
    readonly axis: "x"|"y"
    readonly span: number
}

/** The mirrors across the middle of an arena that give back its shape. */
function mirrorsOf({ loops, width, height }: ArenaShape): Mirror[] {
    const points = loops.flat()
    const mirrors: Mirror[] = [{ axis: "x", span: width }, { axis: "y", span: height }]
    return mirrors.filter(({ axis, span }) => points.every(({ x, y }) => {
        const image = axis === "x" ? new Vector2(span - x, y) : new Vector2(x, span - y)
        return points.some(point => point.distance(image) <= 1e-6)
    }))
}

/** A line called for, then its mirrors that split another column or row. */
function reflected(need: Need, mirrors: readonly Mirror[], rulers: Rulers|null): Need[] {
    const ruler = rulers?.[need.axis]
    const images = mirrors.filter(({ axis }) => axis === need.axis).map(({ span }) => {
        const middle = ruler ? (ruler.toMeters(need.cut) + ruler.toMeters(need.cut + 1)) / 2 : need.cut + 0.5
        const across = span - middle
        return { ...need, cut: Math.floor(ruler ? ruler.toGrid(across) : across) }
    })
    return [need, ...images.filter(image => image.cut !== need.cut)]
}

/** Would a line cross a side at 45 degrees of a loop taken as it is, which no line may? */
function crosses({ axis, cut }: Need, loops: readonly Walked[]): boolean {
    return loops.some(({ exact }) => exact?.corners.some((from, index) => {
        const to = exact.corners[(index + 1) % exact.corners.length]
        if(from.x === to.x || from.y === to.y) return false
        return cut >= Math.min(from[axis], to[axis]) && cut < Math.max(from[axis], to[axis])
    }))
}

/**
 * The lines most called for, each with its mirrors, no two of them close along an axis but a line and its
 * own mirrors.
 */
function batchOf(
    needs: readonly Need[], loops: readonly Walked[], mirrors: readonly Mirror[], rulers: Rulers|null,
): Need[][] {
    const batch: Need[][] = []
    for(const need of needs){
        if(batch.flat().length >= BATCH || need.weight < needs[0].weight * LEAST_NEED) break
        const group = reflected(need, mirrors, rulers)
        if(group.some(line => crosses(line, loops))) continue
        const close = batch.flat().some(({ axis, cut }) => group.some(line => {
            return axis === line.axis && Math.abs(cut - line.cut) < SPACING
        }))
        if(!close) batch.push(group)
    }
    return batch
}

/** Add lines by batches where floor cells stretch the most, a batch halved when it does not help. */
function lined(
    loops: readonly Walked[], rulers: Rulers|null, diagonals: boolean, mirrors: readonly Mirror[],
): ArenaGrid {
    const built = (lines: Lines): Judged => {
        return judged(new ArenaGrid(loops, rulers, lines, true, diagonals), lines)
    }
    let best = built(NO_LINES)
    for(let round = 0; round < LINE_ROUNDS; round++){
        const batch = batchOf(best.needs, loops, mirrors, rulers)
        let found: Judged|null = null
        for(let count = batch.length; count > 0 && !found; count = Math.floor(count / 2)){
            const lines = { x: [...best.lines.x], y: [...best.lines.y] }
            for(const { axis, cut } of batch.slice(0, count).flat()) lines[axis].push(cut)
            try {
                const tried = built(lines)
                if(tried.score < best.score - GAIN) found = tried
            } catch{
                continue
            }
        }
        if(!found) break
        best = found
    }
    // NO LINE ADDED: THE POINTS OF THE STRAIGHT SIDES STAY WHERE MEANT //
    const added = best.lines.x.length + best.lines.y.length
    return added === 0 ? new ArenaGrid(loops, rulers, NO_LINES, false, diagonals) : best.grid
}

/**
 * How much the floor of a grid deforms what it shows: how far on average its cells are from the size they
 * are meant, and how much too long they are.
 */
function deformationOf(grid: ArenaGrid): number {
    let total = 0
    let excess = 0
    let cells = 0
    for(let row = grid.top; row < grid.top + grid.rows; row++){
        for(let column = grid.left; column < grid.left + grid.columns; column++){
            const lengths = floorLengths(grid, column, row)
            if(!lengths) continue
            excess += Math.max(0, Math.max(...lengths.flat()) - LONG_CELL) ** 2
            if(!grid.floor(column, row)) continue
            const a = grid.point(column, row)
            const b = grid.point(column + 1, row)
            const c = grid.point(column + 1, row + 1)
            const d = grid.point(column, row + 1)
            const [wide, high] = [grid.width(column) * 2, grid.height(row) * 2]
            const ax = (b.x - a.x + c.x - d.x) / wide
            const ay = (b.y - a.y + c.y - d.y) / wide
            const bx = (d.x - a.x + c.x - b.x) / high
            const by = (d.y - a.y + c.y - b.y) / high
            // THE GREATEST AND THE LEAST STRETCH OF THE CELL FROM WHAT IT IS MEANT //
            const one = Math.hypot((ax + by) / 2, (ay - bx) / 2)
            const other = Math.hypot((ax - by) / 2, (ay + bx) / 2)
            total += Math.max(one + other, 1 / Math.max(0.1, Math.abs(one - other))) - 1
            cells++
        }
    }
    return (total + excess) / cells
}

/**
 * The sets of rulers a fitted grid chooses between, each with a line on every straight side: with the lines
 * the holes ask for, with no asked line, with those on the sharp corners of the holes, and, for a shape
 * mostly of slanted and curved walls, with every asked line farther apart.
 */
function choicesOf({ loops }: ArenaShape, { asked: asking, room }: Fitting, diagonals: boolean): Rulers[] {
    const { sides, asked } = marksOf(loops, diagonals)
    const none = rulersOf(sides, { x: [], y: [] }, room)
    if(!asking) return [none]
    const holes = loops.slice(1)
    const choices = [
        rulersOf(sides, marksOf([[], ...holes], diagonals).asked, room),
        none,
        rulersOf(sides, sharpMarks(holes), room),
    ]
    const curved = asked.x.length + asked.y.length > sides.x.length + sides.y.length
    if(curved) choices.push(rulersOf(sides, asked, room * 2))
    if(diagonals) for(const rulers of choices) balanceRhombi(rulers, loops)
    return choices.filter((rulers, index) => !choices.slice(0, index).some(other => {
        return rulers.x.matches(other.x) && rulers.y.matches(other.y)
    }))
}

/** The grid of an arena fitted to its shape, by the rulers deforming its floor the least. */
function fittedGrid(shape: ArenaShape, fitting: Fitting, diagonals: boolean, lines: boolean): ArenaGrid {
    let best: { rulers: Rulers, loops: Walked[], score: number }|null = null
    let failure: unknown = null
    for(const rulers of choicesOf(shape, fitting, diagonals)){
        try {
            const loops = loopsOf(shape, rulers, diagonals)
            const grid = new ArenaGrid(loops, rulers, NO_LINES, false, diagonals, CHOICE_PASSES)
            const score = deformationOf(grid)
            if(!best || score < best.score) best = { rulers, loops, score }
        } catch(error){
            failure = error
        }
    }
    if(!best) throw failure
    if(lines) return lined(best.loops, best.rulers, diagonals, mirrorsOf(shape))
    return new ArenaGrid(best.loops, best.rulers, NO_LINES, false, diagonals)
}

/**
 * The grid of an arena: stuck on its outline first, then on its holes too.
 *
 * @throws {@link Error} When no grid keeps the loops of the arena apart.
 */
export function arenaGrid(
    shape: ArenaShape, { lines, fitting, diagonals = false }: GridOptions = {},
): ArenaGrid {
    // A FITTED GRID TAKES LINES UNLESS TOLD NOT TO //
    if(fitting) return fittedGrid(shape, fitting, diagonals, lines ?? true)
    const loops = loopsOf(shape, null, diagonals)
    if(lines) return lined(loops, null, diagonals, mirrorsOf(shape))
    return new ArenaGrid(loops, null, NO_LINES, false, diagonals)
}
