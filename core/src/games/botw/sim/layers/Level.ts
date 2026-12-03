import { CHUNK_SIZE } from "../world/ChunkTerrain"

/** A level of the simulation: the size of its cells and how often its objects tick. */
export interface Level {

    /** Its rank, 0 for the individual objects, growing with the size. */
    readonly index: number

    /** The side of its cells, in metres; infinite for the level holding the whole world in one cell. */
    readonly size: number

    /** The duration of one of its steps, in seconds of the world. */
    readonly step: number

    /**
     * Whether its objects come from the engines set by the surface of the cell: the levels between L2 and the
     * world, whose number follows the size wanted of the world. The others have a definition of their own.
     */
    readonly parametric: boolean
}

/** How many cells of a level a cell of the next one holds along a side. */
export const LEVEL_RATIO = 4

/**
 * The levels of the world, finest first: a tree of 4×4 cells. L0 the objects, L1 the chunk, L2 4×4 chunks,
 * then the parametric levels, each grouping 4×4 cells of the one below, then the world in one cell.
 *
 * @param parametric - How many levels between L2 and the world.
 */
export function levels(parametric: number): Level[] {
    if(!(Number.isInteger(parametric) && parametric >= 0)) throw new Error(`No ${parametric} parametric levels.`)
    const list: Level[] = [
        { index: 0, size: CHUNK_SIZE, step: 1 / 20, parametric: false },
        { index: 1, size: CHUNK_SIZE, step: 1 / 2, parametric: false },
        { index: 2, size: CHUNK_SIZE * LEVEL_RATIO, step: 2, parametric: false },
    ]
    for(let i = 0; i < parametric; i++){
        const below = list[list.length - 1]!
        list.push({
            index: list.length,
            size: below.size * LEVEL_RATIO,
            step: below.step * 2,
            parametric: true,
        })
    }
    list.push({
        index: list.length,
        size: Infinity,
        step: list[list.length - 1]!.step * 2,
        parametric: false,
    })
    return list
}

/** The levels of the open world: two parametric levels, of 1 km and 4 km. */
export const LEVELS: readonly Level[] = levels(2)

/** The level of the whole world: the last one. */
export const WORLD_LEVEL: Level = LEVELS[LEVELS.length - 1]!

/** The cell of a level holding a point, for the objects that choose their cell from their position. */
export function cellAt(level: Level, x: number, y: number): { x: number, y: number } {
    if(level.size === Infinity) return { x: 0, y: 0 }
    return {
        x: Math.floor(x / level.size),
        y: Math.floor(y / level.size),
    }
}
