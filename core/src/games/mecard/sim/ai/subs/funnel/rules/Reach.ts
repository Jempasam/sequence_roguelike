import type { CardSheet, PlaceEffect } from "../../../../consequence/CardSheet"

import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"

/** How far a blow reaches at most to be said short, in meters. */
const SHORT = 1.5

/** How much the gap must have changed, in meters, to tell. */
const NOTABLE = 0.5

export function length({ across, ahead }: { across: number, ahead: number }): number {
    return Math.sqrt(across * across + ahead * ahead)
}

/** How much further a block leaves the foes it reaches, on average: below 0 when it brings them closer. */
function pushed(effects: readonly PlaceEffect[]): number {
    if(effects.length === 0) return 0
    const total = effects.reduce((sum, { place, shift }) => {
        const after = { across: place.across + shift.across, ahead: place.ahead + shift.ahead }
        return sum + length(after) - length(place)
    }, 0)
    return total / effects.length
}

/** What a sheet tells of the gap to a foe. */
export interface Gap {
    /** Does it hurt, and only close by? */
    readonly short: boolean

    /** How far the unit goes toward the foe. */
    readonly walked: number

    /** How much further it pushes the foe. */
    readonly pushed: number
}

/** The gap of each sheet read: it hangs on nothing else, so it is found once. */
const GAPS = new WeakMap<CardSheet, Gap>()

export function gapOf(sheet: CardSheet): Gap {
    let gap = GAPS.get(sheet)
    if(!gap){
        const blows = sheet.foe.filter(effect => effect.damage > 0)
        gap = {
            short: blows.length > 0 && blows.every(effect => length(effect.place) <= SHORT),
            walked: sheet.movesToward === "foe" ? sheet.stride : sheet.self.move.ahead,
            pushed: pushed(sheet.foe),
        }
        GAPS.set(sheet, gap)
    }
    return gap
}

/**
 * Does a short blow come after blocks that opened the gap, as a push does, or closed it, as a pull or a step
 * does? The memory is how much further the blocks before leave the foe, in meters.
 */
export class Reach implements Rule<number> {

    public start(): number {
        return 0
    }

    public read(gap: number, { sheet }: Block, _: unknown, __: unknown, tally: Tally): number {
        const found = gapOf(sheet)
        if(found.short && gap > NOTABLE) tally.add("reachOpened", 1)
        if(found.short && gap < -NOTABLE) tally.add("reachClosed", 1)
        return gap - found.walked + found.pushed
    }

    public end(): void {}
}
