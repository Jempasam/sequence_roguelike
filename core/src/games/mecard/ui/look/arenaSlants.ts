import { Vector2 } from "../../sim/base/Vector2"

/**
 * The second block of the picture of an arena, right of the first: a room and a pillar amid it with their
 * corners cut, written as a template, `M` floor, `#` wall, `/` and `\` a cell halved by a diagonal. Every way
 * a diagonal runs, ends and passes by a cell shows in it.
 */
export const ARENA_SLANTS: readonly string[] = [
    "############",
    "##/MMMMMM\\##",
    "#/MMMMMMMM\\#",
    "#MMM/##\\MMM#",
    "#MM/####\\MM#",
    "#MM######MM#",
    "#MM######MM#",
    "#MM\\####/MM#",
    "#MMM\\##/MMM#",
    "#\\MMMMMMMM/#",
    "##\\MMMMMM/##",
    "############",
]

/** The walls around a floor, or what stands amid one. */
export type Family = "around"|"middle"

/** A corner of a cell, as 0 or 1 across then down from its top left one. */
export type Corner = readonly [number, number]

/** Cells of floor, of wall, and halved between the two. */
export interface Cells {
    /** Is a cell floor? None halved is. */
    floor(column: number, row: number): boolean

    /** The corner the wall takes of a halved cell, none for a whole cell. */
    half(column: number, row: number): Corner|null
}

/** What a quarter of a whole cell meets around its corner, when a diagonal ends there. */
export interface Meeting {
    /** What it is, its quarter and the three cells around that corner. */
    readonly key: string

    /** The same for a corner a diagonal only passes by, taken when no picture shows this meeting. */
    readonly notch: string

    /** A halved cell met. */
    readonly column: number
    readonly row: number
}

/** The points of a cell the diagonal of a halved one ends on, the one on the left first. */
export function diagonalEnds([x, y]: Corner): [Corner, Corner] {
    return [[0, x === 0 ? 1 - y : y], [1, x === 0 ? y : 1 - y]]
}

/** Does the diagonal of a cell end on a point of the grid? */
function endsOn(cells: Cells, column: number, row: number, x: number, y: number): boolean {
    const wall = cells.half(column, row)
    return wall !== null && diagonalEnds(wall).some(([dx, dy]) => column + dx === x && row + dy === y)
}

export function meetingOf(
    cells: Cells, column: number, row: number, across: -1|1, level: -1|1,
): Meeting|null {
    const own = cells.floor(column, row) ? "f" : "w"
    const [x, y] = [column + (across + 1) / 2, row + (level + 1) / 2]
    let met: Corner|null = null
    // BESIDE, AHEAD, THEN PAST THE CORNER: A CAPITAL WHERE A DIAGONAL ENDS ON IT //
    const seen = [[across, 0], [0, level], [across, level]].map(([dx, dy], place) => {
        const [other, line] = [column + dx, row + dy]
        const wall = cells.half(other, line)
        if(!wall) return cells.floor(other, line) ? "f" : "w"
        const reached = endsOn(cells, other, line, x, y)
        if(reached) met ??= [other, line]
        // THE CORNER OR THE SIDE OF A HALVED CELL TURNED TO THIS ONE //
        const toward = (axis: 0|1, way: number): boolean => wall[axis] * 2 - 1 === -way
        if(place === 2) return reached ? "D" : toward(0, dx) && toward(1, dy) ? "w" : "f"
        const type = (dx !== 0 ? toward(0, dx) : toward(1, dy)) ? "w" : "f"
        return reached ? type.toUpperCase() : type
    })
    if(!met) return null
    const [other, line]: Corner = met
    const quarter = `${own} ${across} ${level}`
    const passed = `${own.toUpperCase()}${own.toUpperCase()}${own === "f" ? "w" : "f"}`
    return { key: `${quarter} ${seen.join("")}`, notch: `${quarter} ${passed}`, column: other, row: line }
}

/** For each end of the diagonal of a halved cell, does another diagonal go on from it? */
export function goingOn(cells: Cells, column: number, row: number): [boolean, boolean] {
    const [first, last] = diagonalEnds(cells.half(column, row)!).map(([dx, dy]) => {
        const [x, y] = [column + dx, row + dy]
        return [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].some(([other, line]) => {
            return (other !== column || line !== row) && endsOn(cells, other, line, x, y)
        })
    })
    return [first, last]
}

/** The cells of the slanted block, as its rows write them. */
const BLOCK: Cells = {
    floor: (column, row) => ARENA_SLANTS[row]?.[column] === "M",
    half: (column, row) => {
        const written = ARENA_SLANTS[row]?.[column]
        if(written !== "/" && written !== "\\") return null
        // THE FLOOR IS ON THE SIDE OF THE WHOLE CELLS OF FLOOR, ABOVE OR ON THE SIDE THE DIAGONAL OPENS //
        const rising = written === "/"
        const above = ARENA_SLANTS[row - 1]?.[column] === "M"
        const upper = above || ARENA_SLANTS[row][column + (rising ? -1 : 1)] === "M"
        if(rising) return upper ? [1, 1] : [0, 0]
        return upper ? [0, 1] : [1, 0]
    },
}

/** Which family a cell of the block belongs to: the pillar in its middle, or the walls around. */
function familyAt(column: number, row: number): Family {
    return column >= 3 && column <= 8 && row >= 3 && row <= 8 ? "middle" : "around"
}

/** The cells of the block showing each meeting, and each end of a halved cell, by family. */
const SOURCES = sources()

function sources(): ReadonlyMap<string, Vector2> {
    const found = new Map<string, Vector2>()
    const add = (key: string, cell: Vector2): void => {
        if(!found.has(key)) found.set(key, cell)
    }
    ARENA_SLANTS.forEach((written, row) => {
        for(let column = 0; column < written.length; column++){
            const cell = new Vector2(column, row)
            const wall = BLOCK.half(column, row)
            if(wall){
                goingOn(BLOCK, column, row).forEach((goes, end) => {
                    add(`end ${wall} ${end} ${goes} ${familyAt(column, row)}`, cell)
                })
                continue
            }
            for(const across of [-1, 1] as const){
                for(const level of [-1, 1] as const){
                    const meeting = meetingOf(BLOCK, column, row, across, level)
                    if(meeting) add(`${meeting.key} ${familyAt(meeting.column, meeting.row)}`, cell)
                }
            }
        }
    })
    return found
}

const either = (key: string, family: Family): Vector2|undefined => {
    return SOURCES.get(`${key} ${family}`) ?? SOURCES.get(`${key} ${family === "around" ? "middle" : "around"}`)
}

/** The cell of the block showing a meeting, from the top left of the block; none when none shows it. */
export function meetingSource({ key, notch }: Meeting, family: Family): Vector2|null {
    return either(key, family) ?? either(notch, family) ?? null
}

/** The cell of the block showing an end of a halved cell, 0 the left one, from the top left of the block. */
export function endSource(wall: Corner, end: 0|1, goes: boolean, family: Family): Vector2 {
    return either(`end ${wall} ${end} ${goes}`, family) ?? either(`end ${wall} ${end} ${!goes}`, family)!
}
