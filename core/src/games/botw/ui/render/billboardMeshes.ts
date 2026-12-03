import type { BillboardMode, MeshBuilder } from "../../../../engine/gpu"
import type { ObjectInstance } from "../../sim/objects/ObjectKind"
import type { ImpostorBounds } from "../models/impostors"

/** How a billboard of an impostor is drawn: how it turns, and whether it sways in the wind. */
export interface BillboardStyle {
    readonly mode: BillboardMode

    /** For a billboard turning around the vertical, how much it follows the eye off it, from 0 to 1. */
    readonly tilt: number

    /** Does its top sway in the wind, as foliage? */
    readonly sway: boolean
}

/** The steps of the tilt the code of a billboard holds. */
const TILT_STEPS = 15

/**
 * The number in the fourth component of `aData` of a billboard: its impostor, whether it sways, its mode and
 * its tilt, read back by the shader of the billboards.
 */
export function billboardCode(impostor: number, style: BillboardStyle): number {
    const tilt = Math.round(Math.min(1, Math.max(0, style.tilt)) * TILT_STEPS)
    return impostor * 128 + (style.sway ? 64 : 0) + style.mode * 16 + tilt
}

/**
 * Add the billboard of an object: a card of four vertices, each holding the foot of the card and its
 * corner, which the vertex stage of the billboards spreads toward the eye. The builder's transform is not
 * used.
 */
export function addBillboard(
    builder: MeshBuilder, object: Pick<ObjectInstance, "x" | "y" | "z" | "scale" | "yaw">, impostor: number, bounds: ImpostorBounds,
    style: BillboardStyle,
): void {
    const { scale } = object
    const z = object.z + bounds.bottom * scale
    const card = { halfWidth: bounds.halfWidth * scale, height: bounds.height * scale, heading: object.yaw }
    addCard(builder, object.x, object.y, z, card, impostor, style)
}

/** The size of a card of an impostor, and the heading it is seen from or, kept, its width follows. */
export interface Card {
    readonly halfWidth: number
    readonly height: number
    readonly heading: number
}

/**
 * Add a card of an impostor whose foot is at a point, of any size: a piece of rampart is as long as it is.
 */
export function addCard(
    builder: MeshBuilder, x: number, y: number, z: number, card: Card, impostor: number,
    style: BillboardStyle,
): void {
    const code = billboardCode(impostor, style)
    const base = builder.begin(4)
    for(const [side, rise] of CORNERS){
        builder.raw(x, y, z, side, rise, 1, 1, 1, 1, card.halfWidth, card.height, card.heading, code)
    }
    builder.triangle(base, base + 1, base + 2)
    builder.triangle(base, base + 2, base + 3)
}

/**
 * The corners of a card: the side, 0 left and 1 right, and the rise, 0 at the foot and 1 at the top. They go
 * in `aUV`, whole numbers from 0 the vertex holds as unsigned 16 bits: no negative.
 */
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]] as const
