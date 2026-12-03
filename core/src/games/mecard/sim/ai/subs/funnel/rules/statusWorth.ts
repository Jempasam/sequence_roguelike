import type { Side, SheetStatus } from "../../../../consequence/CardSheet"

import { STATUS_SIDES } from "../../../../evaluation/weights"

/** The most levels of a status that count: a longer one weighs as much as this. */
const LEVEL_CAP = 5

/** What some statuses put on a unit of a side are worth: its levels, a cost when it works against us. */
export function statusWorth(statuses: readonly SheetStatus[], side: Side): number {
    return statuses.reduce((sum, { type, level }) => {
        return sum + STATUS_SIDES[side][type.polarity] * Math.min(level, LEVEL_CAP)
    }, 0)
}
