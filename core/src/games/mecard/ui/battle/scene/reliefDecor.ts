import type { Point } from "../../../../../engine/math"
import type { DecorStyle } from "../../look/arenaStyles"

/** The side of a cell of the grid decorations are sown on, one at most in each, in meters. */
const SOWING_STEP = 0.9

/** How far from the middle of its cell a decoration may be shaken, as a share of the cell. */
const SHAKE = 0.35

/** A decoration sown: which, where its middle lies on the ground, how large, and is it mirrored? */
export interface SownDecor {
    readonly style: DecorStyle
    readonly at: Point
    readonly size: number
    readonly mirrored: boolean
}

/** Is a disc of a radius, around a point of the arena, wholly in a zone? */
export type ZoneTest = (point: Point, radius: number) => boolean

/** A box of the arena, in meters. */
export interface SowingBox {
    readonly left: number
    readonly top: number
    readonly right: number
    readonly bottom: number
}

/** A number from 0 to 1 that a place, a rank and a seed always give. */
export function draw(column: number, row: number, rank: number, seed: number): number {
    const mixed = Math.imul(column, 374761393) + Math.imul(row, 668265263) + Math.imul(rank, 1442695041)
    let hash = (mixed + seed) | 0
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

/** A seed a text always gives. */
export function seedOf(text: string): number {
    let hash = 2166136261
    for(let index = 0; index < text.length; index++){
        hash = Math.imul(hash ^ text.charCodeAt(index), 16777619)
    }
    return hash | 0
}

/**
 * The decorations of a zone, sown a little at random over a box, each wholly in the zone, its margin from
 * the edge. A cell of a shaken grid holds one at most, so two never lie on each other. A seed always gives
 * the same.
 */
export function sowDecor(
    styles: readonly DecorStyle[], box: SowingBox, inZone: ZoneTest, seed: number,
): SownDecor[] {
    const sown: SownDecor[] = []
    const chance = SOWING_STEP * SOWING_STEP
    for(let row = Math.floor(box.top / SOWING_STEP); row * SOWING_STEP < box.bottom; row++){
        for(let column = Math.floor(box.left / SOWING_STEP); column * SOWING_STEP < box.right; column++){
            let pick = draw(column, row, 0, seed)
            const style = styles.find(each => {
                pick -= each.density * chance
                return pick < 0
            })
            if(!style) continue
            const at = {
                x: (column + 0.5 + (draw(column, row, 1, seed) - 0.5) * 2 * SHAKE) * SOWING_STEP,
                y: (row + 0.5 + (draw(column, row, 2, seed) - 0.5) * 2 * SHAKE) * SOWING_STEP,
            }
            if(!inZone(at, style.margin)) continue
            const [least, most] = style.sizes
            sown.push({
                style, at,
                size: least + draw(column, row, 3, seed) * (most - least),
                mirrored: draw(column, row, 4, seed) < 0.5,
            })
        }
    }
    return sown
}
