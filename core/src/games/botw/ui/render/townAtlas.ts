import { IMPOSTOR_VIEWS } from "../models/impostors"

/** The side of a frame of the atlas of the towns, and the margin within it, in texels. */
export const TOWN_FRAME = 64
export const TOWN_INSET = 3

/** How many frames a row of the atlas of the towns holds: two impostors of {@link IMPOSTOR_VIEWS} views. */
export const TOWN_ROW = 2 * IMPOSTOR_VIEWS

/** The size of the atlas of the towns, in texels. */
export const TOWN_ATLAS_WIDTH = TOWN_FRAME * TOWN_ROW
export const TOWN_ATLAS_HEIGHT = 4096

/** How many impostors of towns, or pieces of them, the atlas holds at once. */
export const TOWN_SLOTS = (TOWN_ATLAS_HEIGHT / TOWN_FRAME) * 2

/** Where the first frame of a slot of the atlas of the towns is, in texels. */
export function slotCorner(slot: number): { x: number, y: number } {
    const frame = slot * IMPOSTOR_VIEWS
    return { x: (frame % TOWN_ROW) * TOWN_FRAME, y: Math.floor(frame / TOWN_ROW) * TOWN_FRAME }
}
