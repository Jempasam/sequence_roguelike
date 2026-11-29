import { Vector2 } from "../base/Vector2"

/** The cell of a template that can be walked on. */
export const FLOOR_CELL = "M"

/** The cell of a template that cannot: a wall, or what lies outside. */
export const WALL_CELL = "#"

/** The most meters a side of an arena may take: what the search of a path can cover. */
export const MAX_ARENA_SIDE = 32

/** A rectangle of cells that are walls, in meters of the arena: its corner and its size. */
export interface WallRect {
    readonly x: number
    readonly y: number
    readonly width: number
    readonly height: number
}

/**
 * The shape of an arena, drawn as rows of cells of a meter: {@link FLOOR_CELL} where a unit may stand,
 * {@link WALL_CELL} elsewhere. The margin of walls around the floor is only drawn: the arena is the box that
 * holds the floor.
 *
 * @remarks
 * A template is plain data, so a save only writes its rows. Every cell is a square meter: the walls of the
 * arena are the merged rectangles of the cells of wall that lie inside the box.
 */
export class ArenaTemplate {


    /** How many meters wide the arena is: the box that holds the floor. */
    public readonly width: number

    /** How many meters high the arena is. */
    public readonly height: number

    /** How many cells of margin lie left of the arena, over it, right of it and under it. */
    public readonly margin: {
        readonly left: number
        readonly top: number
        readonly right: number
        readonly bottom: number
    }

    /**
     * @param rows - The rows of the drawing, each as long as the others.
     * @throws {@link Error} When the rows are not a rectangle of the two cells, hold no floor, leave a floor
     * that is not one piece, or are larger than the search of a path can cover.
     */
    constructor(public readonly rows: readonly string[]){
        if(rows.length === 0) throw new Error("A template of an arena needs at least one row.")
        const columns = rows[0].length
        rows.forEach((row, index) => {
            if(row.length !== columns){
                throw new Error(`Row ${index + 1} of the template has ${row.length} cells, the first has ${columns}.`)
            }
            for(const cell of row){
                if(cell !== FLOOR_CELL && cell !== WALL_CELL){
                    throw new Error(`Row ${index + 1} of the template holds "${cell}": write "${FLOOR_CELL}" or "${WALL_CELL}".`)
                }
            }
        })
        let left = columns, right = -1, top = rows.length, bottom = -1
        rows.forEach((row, y) => {
            for(let x = 0; x < columns; x++){
                if(row[x] !== FLOOR_CELL) continue
                left = Math.min(left, x)
                right = Math.max(right, x)
                top = Math.min(top, y)
                bottom = Math.max(bottom, y)
            }
        })
        if(right < 0) throw new Error(`The template holds no floor: write some "${FLOOR_CELL}".`)
        this.width = right - left + 1
        this.height = bottom - top + 1
        if(this.width > MAX_ARENA_SIDE || this.height > MAX_ARENA_SIDE){
            throw new Error(
                `The floor of the template is ${this.width} by ${this.height} meters: a side may not pass ${MAX_ARENA_SIDE}.`,
            )
        }
        this.margin = { left, top, right: columns - 1 - right, bottom: rows.length - 1 - bottom }
        this.#columns = columns
        if(this.#pieces() > 1) throw new Error("The floor of the template must be one piece: its parts do not touch.")
    }


    /** Is the cell with the meter of the arena at a column and a row, from its top left corner, a floor? */
    public floorAt(column: number, row: number): boolean {
        if(column < 0 || row < 0 || column >= this.width || row >= this.height) return false
        return this.rows[row + this.margin.top][column + this.margin.left] === FLOOR_CELL
    }

    /** Is the whole of a disc on the floor, none of it over a wall or outside the arena? */
    public holds(point: Vector2, radius: number): boolean {
        const first = Math.floor(point.x - radius)
        const last = Math.floor(point.x + radius)
        const high = Math.floor(point.y - radius)
        const low = Math.floor(point.y + radius)
        for(let row = high; row <= low; row++) for(let column = first; column <= last; column++){
            if(this.floorAt(column, row)) continue
            const nearX = Math.min(column + 1, Math.max(column, point.x))
            const nearY = Math.min(row + 1, Math.max(row, point.y))
            if(Math.hypot(point.x - nearX, point.y - nearY) < radius) return false
        }
        return true
    }

    /** The closest point to another where a disc of a radius stands on the floor. */
    public nearest(point: Vector2, radius: number): Vector2 {
        const inside = new Vector2(
            Math.min(this.width - radius, Math.max(radius, point.x)),
            Math.min(this.height - radius, Math.max(radius, point.y)),
        )
        if(this.holds(inside, radius)) return inside
        let best: Vector2|null = null
        let gap = Infinity
        for(let row = 0; row < this.height; row++) for(let column = 0; column < this.width; column++){
            if(!this.floorAt(column, row)) continue
            const middle = new Vector2(column + 0.5, row + 0.5)
            const spot = this.holds(middle, radius) ? middle : null
            if(spot === null) continue
            const away = spot.distance(point)
            if(away < gap){
                gap = away
                best = spot
            }
        }
        return best ?? new Vector2(this.width / 2, this.height / 2)
    }

    /** The floor cell, as the middle of its meter, closest to the middle of the box of the arena. */
    public middle(): Vector2 {
        return this.nearest(new Vector2(this.width / 2, this.height / 2), 0.5)
    }

    /**
     * The walls inside the box of the arena, the cells of wall merged in as few rectangles as a sweep by rows
     * finds: runs of a row, then rows with the same run stacked.
     */
    public walls(): WallRect[] {
        const open = new Map<string, { x: number, y: number, width: number, height: number }>()
        const done: WallRect[] = []
        for(let row = 0; row <= this.height; row++){
            const runs = new Set<string>()
            if(row < this.height){
                let column = 0
                while(column < this.width){
                    if(this.floorAt(column, row)){
                        column++
                        continue
                    }
                    const start = column
                    while(column < this.width && !this.floorAt(column, row)) column++
                    runs.add(`${start}:${column - start}`)
                }
            }
            for(const [key, rect] of [...open]){
                if(runs.has(key)){
                    rect.height++
                    runs.delete(key)
                } else {
                    done.push(rect)
                    open.delete(key)
                }
            }
            for(const key of runs){
                const [start, width] = key.split(":").map(Number)
                open.set(key, { x: start, y: row, width, height: 1 })
            }
        }
        return done
    }

    /**
     * Where units may start, on the floor: rows from one end of the arena, a spot every two meters, the rows
     * kept one meter apart.
     *
     * @param bottom - Start from the bottom row, else from the top one.
     * @param count - How many spots.
     */
    public starts(bottom: boolean, count: number): Vector2[] {
        const spots: Vector2[] = []
        const rows = Array.from({ length: this.height }, (_, row) => bottom ? this.height - 1 - row : row)
        for(const row of rows){
            const cells: number[] = []
            for(let column = 0; column < this.width; column++){
                const middle = new Vector2(column + 0.5, row + 0.5)
                if(this.floorAt(column, row) && this.holds(middle, 0.5)) cells.push(column)
            }
            const spread = cells.filter((_, index) => index % 2 === 0)
            for(const column of spread){
                spots.push(new Vector2(column + 0.5, row + 0.5))
                if(spots.length === count) return spots
            }
        }
        return spots
    }


    readonly #columns: number

    /** How many pieces the floor is made of, by cells touching along a side. */
    #pieces(): number {
        const seen = new Set<number>()
        let pieces = 0
        for(let row = 0; row < this.height; row++) for(let column = 0; column < this.width; column++){
            if(!this.floorAt(column, row) || seen.has(row * this.#columns + column)) continue
            pieces++
            const stack = [[column, row]]
            while(stack.length > 0){
                const [x, y] = stack.pop()!
                const id = y * this.#columns + x
                if(seen.has(id) || !this.floorAt(x, y)) continue
                seen.add(id)
                stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
            }
        }
        return pieces
    }
}
