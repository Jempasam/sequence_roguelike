import { PHASE_STRIP_HEIGHT } from "./PhaseStrip"

/** The space around the panels of the battle screen, in virtual pixels. */
export const MARGIN = 4

/** The space between two panels of the battle screen, in virtual pixels. */
export const GAP = 3

/** Where the button of the round lies, at the top middle under the steps of the round, in virtual pixels. */
export const ROUND_TOP = MARGIN + PHASE_STRIP_HEIGHT + GAP

/** The share of the width of the interface each side column takes. */
const SIDE_SHARE = 0.27

/** The share of the width of the interface the chain takes, more than the column over it. */
const CHAIN_SHARE = 0.4

/** The share of the height of the interface the panel of the unit selected takes at most. */
export const INFO_SHARE = 0.35

/** How wide each side column is for an interface of a width, in virtual pixels. */
export function sideWidth(width: number): number {
    return Math.floor(width * SIDE_SHARE)
}

/** How wide the panel of the chain is for an interface of a width, in virtual pixels. */
export function chainWidth(width: number): number {
    return Math.max(sideWidth(width), Math.floor(width * CHAIN_SHARE))
}

/** How wide the panel of the actions may be for an interface of a width, in virtual pixels. */
export function actionsRoom(width: number): number {
    return Math.max(0, width - 2 * MARGIN - GAP - chainWidth(width))
}

/** A rectangle of the interface, in virtual pixels. */
export interface UiRect {
    readonly left: number
    readonly top: number
    readonly right: number
    readonly bottom: number
}

/** What the panels of the battle screen ask for, in virtual pixels: what they show sets it. */
export interface BattleNeeds {
    readonly actions: { readonly width: number, readonly height: number }

    /** How tall the chain is, none when no chain is shown. */
    readonly chain: number

    /** How large the picture of the unit selected is, none when no unit is. */
    readonly portrait: { readonly width: number, readonly height: number }|null

    /** How large the panel of the unit selected is when simplified, none when it takes the room it may. */
    readonly info: { readonly width: number, readonly height: number }|null

    /** How tall the units are when simplified, none when they take the room they may. */
    readonly units: number|null
}

/** Where each panel of the battle screen lies, over the arena. */
export interface BattleGrid {
    /** The picture of the unit selected, at the top left, empty when no unit is. */
    readonly portrait: UiRect

    /** The stats of the unit selected and the journal, under its picture. */
    readonly info: UiRect

    /** What the players act with, at the bottom left. */
    readonly actions: UiRect

    /** The units in the order they play, at the top right. */
    readonly units: UiRect

    /** The chain of the unit selected, at the bottom right. */
    readonly chain: UiRect

    /** What the panels leave between the two side columns, over the bottom ones. */
    readonly clear: UiRect
}

/**
 * Lay out the panels of the battle screen over its arena:
 *
 * ```
 * portrait        units
 * info    clear   units
 * actions       chain
 * ```
 *
 * The picture and the panels at the bottom keep the size they ask for. The units take what the chain leaves,
 * and the info what lies between the picture and the actions, up to its share of the height, unless
 * simplified. The chain reaches farther toward the middle than the column of the units.
 *
 * @param width - The size of the interface, in virtual pixels.
 */
export function battleGrid(width: number, height: number, needs: BattleNeeds): BattleGrid {
    const side = sideWidth(width)
    const left = MARGIN
    const right = width - MARGIN
    const bottom = height - MARGIN
    const actionsWidth = Math.min(actionsRoom(width), Math.max(side, needs.actions.width))
    const actionsTop = Math.max(MARGIN, bottom - needs.actions.height)
    const chainTop = Math.max(MARGIN, bottom - needs.chain)
    const over = (top: number): number => Math.max(MARGIN, top - GAP)
    const above = over(actionsTop)
    // THE PICTURE, THEN THE INFO UNDER IT //
    const portraitWidth = Math.min(side, needs.portrait?.width ?? 0)
    const portraitBottom = Math.min(MARGIN + (needs.portrait?.height ?? 0), above)
    const infoTop = needs.portrait ? Math.min(portraitBottom + GAP, above) : MARGIN
    const infoHeight = needs.info?.height ?? Math.floor(height * INFO_SHARE)
    const infoBottom = Math.max(infoTop, Math.min(infoTop + infoHeight, above))
    const infoWidth = Math.min(side, needs.info?.width ?? side)
    // THE UNITS //
    const room = needs.chain > 0 ? over(chainTop) : bottom
    const unitsBottom = needs.units === null ? room : Math.min(MARGIN + needs.units, room)
    const clearLeft = left + side + GAP
    return {
        portrait: { left, top: MARGIN, right: left + portraitWidth, bottom: portraitBottom },
        info: { left, top: infoTop, right: left + infoWidth, bottom: infoBottom },
        actions: { left, top: actionsTop, right: left + actionsWidth, bottom },
        units: { left: right - side, top: MARGIN, right, bottom: unitsBottom },
        chain: { left: right - chainWidth(width), top: chainTop, right, bottom },
        clear: {
            left: clearLeft, top: MARGIN, right: Math.max(clearLeft, right - side - GAP),
            bottom: over(Math.min(actionsTop, chainTop)),
        },
    }
}
