import type { Vector2 } from "../../../sim/base/Vector2"

/** How tall the foot of a wall is, the squashed face darkening toward the ground, in meters. */
export const FOOT_HEIGHT = 1 / 3

/** How much of the shade of its face is left at the very bottom of a wall. */
export const FOOT_SHADE = 0.55

/** The farthest a mitred corner reaches, in widths of its band. */
const MITRE_LIMIT = 2

const EPSILON = 1e-9

/** A piece of a wall, between two heights in meters, within one row of the tiles laid down from its top. */
export interface SidePiece {
    readonly upper: number
    readonly lower: number

    /** Its row of tiles, from 0 at the top of the wall: a tile spans the meter under `top - row`. */
    readonly row: number

    /** How much of the shade of its face is left at its top and at its bottom. */
    readonly upperShade: number
    readonly lowerShade: number
}

/**
 * Cut a wall in pieces from its top: at every meter, where its tiles repeat, and at the top of its foot, half
 * the wall at most. Only the foot darkens, down to the ground.
 */
export function sidePieces(low: number, high: number): SidePiece[] {
    const foot = Math.min(FOOT_HEIGHT, (high - low) / 2)
    if(foot <= EPSILON) return []
    const knee = low + foot
    const rows = Array.from({ length: Math.ceil(high - low - EPSILON) }, (_, index) => high - index)
    const cuts = [...rows, knee, low]
        .sort((a, b) => b - a)
        .filter((cut, index, all) => index === 0 || all[index - 1] - cut > EPSILON)
    const shadeAt = (height: number): number => {
        return height >= knee - EPSILON ? 1 : FOOT_SHADE + (1 - FOOT_SHADE) * (height - low) / foot
    }
    return cuts.slice(1).map((lower, index) => {
        const upper = cuts[index]
        return {
            upper, lower, row: Math.floor(high - upper + EPSILON),
            upperShade: shadeAt(upper), lowerShade: shadeAt(lower),
        }
    })
}

/**
 * The corners of a closed loop moved aside by a width, mitred: the bands between each side and its moved copy
 * meet along one line at every corner, without a gap or an overlap.
 *
 * @param away - For each side, from a corner to the next, the unit normal it moves along.
 */
export function mitred(loop: readonly Vector2[], away: readonly Vector2[], width: number): Vector2[] {
    return loop.map((corner, index) => {
        const before = away[(index + loop.length - 1) % loop.length]
        const after = away[index]
        const spread = 1 + before.dot(after)
        const offset = spread > EPSILON ? before.plus(after).times(width / spread) : after.times(width)
        const reach = offset.length
        const most = MITRE_LIMIT * width
        return corner.plus(reach > most ? offset.times(most / reach) : offset)
    })
}
