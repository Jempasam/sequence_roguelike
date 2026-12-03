import type { Block } from "@game/core-src/games/mecard/sim/ai/subs/funnel/blocks"
import type { Rule } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Rule"
import { EMPTY_SITUATION } from "@game/core-src/games/mecard/sim/ai/subs/funnel/situation"
import type { Situation } from "@game/core-src/games/mecard/sim/ai/subs/funnel/situation"
import { Tally } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Tally"
import { EMPTY_SHEET } from "@game/core-src/games/mecard/sim/consequence/CardSheet"
import type { CardSheet, PlaceEffect, SelfEffect } from "@game/core-src/games/mecard/sim/consequence/CardSheet"

const NONE = { across: 0, ahead: 0 }

/** An effect on a target standing somewhere, of which only what is told is not nothing. */
export function effect(what: Partial<PlaceEffect> = {}): PlaceEffect {
    return {
        place: NONE, damage: 0, nature: null, heal: 0, shield: 0, statuses: [], shift: NONE, slam: 0, ...what,
    }
}

/** A block whose sheet is nothing but what is told: a usable when it is not an action. */
export function blockOf(
    sheet: Partial<Omit<CardSheet, "self">> & { self?: Partial<SelfEffect> } = {}, action = true,
): Block {
    const { self, ...rest } = sheet
    return {
        key: "", cards: [], action, sheet: { ...EMPTY_SHEET, ...rest, self: { ...EMPTY_SHEET.self, ...self } },
    }
}

/** A situation with only what is told in it. */
export function situationWith(what: Partial<Situation>): Situation {
    return { ...EMPTY_SITUATION, ...what }
}

/** What a rule tells of blocks read in turn, the chain ending after the last one. */
export function signalsOf<M>(rule: Rule<M>, ...blocks: Block[]) {
    const tally = new Tally()
    const memory = blocks.reduce((before, block) => rule.read(before, block, null, null, tally), rule.start())
    rule.end(memory, null, { cards: [], usables: [] }, tally)
    return tally.signals()
}
