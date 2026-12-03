import { ArenaShape } from "../../arena/ArenaShape"
import type { SavedLoop } from "../../arena/ArenaShape"
import { templateShape } from "../../arena/templateShape"
import { Vector2 } from "../../base/Vector2"
import type { Visual } from "../../base/Visual"
import type { FightArena } from "../../fight/FightType"

// The pieces the arenas of the catalog are drawn with.

/** A loop through points `[x, y]`, or `[x, y, centerX, centerY]` for one an arc reaches. */
export function through(...points: number[][]): SavedLoop {
    return { points }
}

/** A round loop. */
export function disc(x: number, y: number, radius: number): SavedLoop {
    return { circle: [x, y, radius] }
}

/** A rectangular loop from its top left corner. */
export function box(x: number, y: number, width: number, height: number): SavedLoop {
    return through([x, y], [x + width, y], [x + width, y + height], [x, y + height])
}

/** A regular polygon of some corners around a center, the first corner at an angle in turns. */
export function ngon(x: number, y: number, radius: number, corners: number, turn = 0): SavedLoop {
    const points = Array.from({ length: corners }, (_, index) => {
        const angle = 2 * Math.PI * (turn + index / corners)
        return [round(x + radius * Math.cos(angle)), round(y + radius * Math.sin(angle))]
    })
    return { points }
}

/** Round discs spaced evenly around a center, the first at an angle in turns. */
export function ring(
    x: number, y: number, around: number, count: number, radius: number, turn = 0,
): SavedLoop[] {
    return Array.from({ length: count }, (_, index) => {
        const angle = 2 * Math.PI * (turn + index / count)
        return disc(round(x + around * Math.cos(angle)), round(y + around * Math.sin(angle)), radius)
    })
}

/** An arena from a loop around the floor and the loops of what stands in it. */
export function arena(look: Visual, outline: SavedLoop, holes: SavedLoop[] = []): FightArena {
    return { look, shape: ArenaShape.load({ outline, holes }) }
}

/** The rows of a hall of floor, its four corners cut on a number of cells. */
export function hallRows(width: number, height: number, cut = 0): string[] {
    return Array.from({ length: height }, (_, y) => {
        const top = y < cut ? cut - 1 - y : -1
        const bottom = y >= height - cut ? y - (height - cut) : -1
        const pad = Math.max(top, bottom)
        if(pad < 0) return "M".repeat(width)
        const left = top >= 0 ? "/" : "\\"
        const right = top >= 0 ? "\\" : "/"
        return "#".repeat(pad) + left + "M".repeat(width - 2 * pad - 2) + right + "#".repeat(pad)
    })
}

/** A hall of floor with cut corners and pillars: see {@link hallRows}. */
export function hall(
    look: Visual, width: number, height: number, cut = 0,
    holes: { x: number, y: number, radius: number }[] = [],
): FightArena {
    const pillars = holes.map(({ x, y, radius }) => ({ center: new Vector2(x, y), radius }))
    return { look, shape: templateShape(hallRows(width, height, cut), pillars) }
}

/** An arena drawn as rows of cells: see {@link templateShape}. */
export function cells(
    look: Visual, rows: string[], holes: { x: number, y: number, radius: number }[] = [],
): FightArena {
    const pillars = holes.map(({ x, y, radius }) => ({ center: new Vector2(x, y), radius }))
    return { look, shape: templateShape(rows, pillars) }
}

/** A pillar of a hall. */
export function pillar(x: number, y: number, radius = 0.6): { x: number, y: number, radius: number } {
    return { x, y, radius }
}

/** The number rounded to a hundredth, as the points of a loop are. */
function round(value: number): number {
    return Math.round(value * 100) / 100
}
