import type { Painter } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"

/** How wide and high the shadow is on each side of the feet, in the height of the character. */
const HALF_WIDTH = 0.28
const HALF_HEIGHT = 0.05

/** The sizes of the disks laid over one another, as shares of the whole: the edge is the faintest. */
const RINGS: readonly number[] = [1, 0.8, 0.6]

/** What each of those disks darkens. */
const DARK = new Color(0, 0, 0, 0.18)

/**
 * The soft shadow under the feet of a standing character. The blend of the painter is the caller's.
 *
 * @param reach - How high the character stands, in pixels.
 */
export function drawFeetShadow(painter: Painter, x: number, y: number, reach: number): void {
    painter.push()
    painter.setTint(DARK)
    painter.translate(x, y)
    painter.scale(1, HALF_HEIGHT / HALF_WIDTH)
    for(const share of RINGS) painter.circle(0, 0, reach * HALF_WIDTH * share)
    painter.pop()
}
