import type { Card } from "../../../card/Card"
import { TurnCard } from "../../../card/subs/movement/TurnCard"

import { EMPTY_SHEET } from "../../CardSheet"
import type { CardSheet, ReachStats } from "../../CardSheet"
import { measureSheet } from "../../measureSheet"

import { BlockSubject } from "./BlockSubject"

/** The sheet of a turn: it faces its direction in the arena, and does nothing else. */
function turnSheet({ direction }: TurnCard): CardSheet {
    const facing = { across: direction.x, ahead: direction.y }
    return { ...EMPTY_SHEET, self: { ...EMPTY_SHEET.self, facing, absolute: true } }
}

/**
 * What playing a block does, a whole tree of cards such as `Sort(Feu)`, as {@link measureSheet} measures it.
 *
 * @param stats - Those of the unit that change what its blocks do, none for a unit with nothing. Its other
 * stats are those of a unit with nothing.
 * @remarks
 * About a hundred battles: kept by the {@link ConsequenceStore}, so a block is measured once for each set of
 * stats. A hint, never a certainty: what hangs on a wall, on a third unit or on a chance is not told. A turn
 * alone is told without any battle: there are as many as directions, and each only faces its own.
 */
export function measureBlock(cards: readonly Card[], stats: ReachStats = {}): CardSheet {
    const [first] = cards
    if(cards.length === 1 && first instanceof TurnCard) return turnSheet(first)
    return measureSheet(new BlockSubject(cards), stats, cards.length + 1)
}
