import { describe, expect, test } from "vitest"
import type { Block } from "@game/core-src/games/mecard/sim/ai/subs/funnel/blocks"
import { Synergy } from "@game/core-src/games/mecard/sim/ai/subs/funnel/rules/Synergy"
import { Tally } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Tally"
import { EMPTY_SHEET } from "@game/core-src/games/mecard/sim/consequence/CardSheet"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"

/** A block holding some cards. */
function holding(count: number): Block {
    return { key: "", cards: Array.from({ length: count }, () => SLASH), action: true, sheet: EMPTY_SHEET }
}

/** What the rule tells of a chain of some cards whose blocks hold some cards. */
function read(cards: number, ...blocks: Block[]) {
    const rule = new Synergy()
    const tally = new Tally()
    const held = blocks.reduce((memory, block) => rule.read(memory, block, null, null, tally), rule.start())
    const chain = { cards: Array.from({ length: cards }, () => SLASH), usables: [] }
    rule.end(held, null, chain, tally)
    return tally.signals()
}

describe("Synergy", () => {
    test("cards joined in one tree → the cards that join another", () => {
        expect(read(3, holding(3))).toEqual({ roughTree: 2, roughDeadCard: 0 })
    })

    test("cards each alone in a block → no tree", () => {
        expect(read(2, holding(1), holding(1))).toEqual({ roughTree: 0, roughDeadCard: 0 })
    })

    test("cards that play in no block → counted dead", () => {
        expect(read(4, holding(2))).toEqual({ roughTree: 1, roughDeadCard: 2 })
    })

    test("a preparation rewritten into more cards than the row holds → no card dead", () => {
        expect(read(2, holding(3))).toEqual({ roughTree: 2, roughDeadCard: 0 })
    })
})
