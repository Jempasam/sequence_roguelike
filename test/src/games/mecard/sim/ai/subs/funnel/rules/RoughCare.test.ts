import { describe, expect, test } from "vitest"
import type { Block } from "@game/core-src/games/mecard/sim/ai/subs/funnel/blocks"
import { RoughCare } from "@game/core-src/games/mecard/sim/ai/subs/funnel/rules/RoughCare"
import { EMPTY_SITUATION } from "@game/core-src/games/mecard/sim/ai/subs/funnel/situation"
import type { Situation } from "@game/core-src/games/mecard/sim/ai/subs/funnel/situation"
import { Tally } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Tally"
import { EMPTY_SHEET } from "@game/core-src/games/mecard/sim/consequence/CardSheet"

function care(heal: number, shield: number): Block {
    const self = { ...EMPTY_SHEET.self, heal, shield }
    return { key: "", cards: [], action: true, sheet: { ...EMPTY_SHEET, self } }
}

/** What the rule tells of blocks read in turn by a side that misses some hearts and has some life. */
function read(situation: Partial<Situation>, ...blocks: Block[]) {
    const rule = new RoughCare({ ...EMPTY_SITUATION, ...situation })
    const tally = new Tally()
    blocks.reduce((memory, block) => rule.read(memory, block, null, null, tally), rule.start())
    return tally.signals()
}

describe("RoughCare", () => {
    test("a heal on a side missing hearts → the hearts it gets back", () => {
        expect(read({ missing: 3, allyLife: 4 }, care(2, 0))).toEqual({ roughHeal: 2, roughShield: 0 })
    })

    test("a heal on a side missing nothing → nothing told", () => {
        expect(read({ missing: 0, allyLife: 4 }, care(2, 0))).toEqual({})
    })

    test("heals adding up past the missing hearts → held to what is missing", () => {
        expect(read({ missing: 3, allyLife: 4 }, care(2, 0), care(2, 0))).toEqual({
            roughHeal: 3, roughShield: 0,
        })
    })

    test("a shield over the life a side has left → held to that life", () => {
        expect(read({ missing: 0, allyLife: 2 }, care(0, 5))).toEqual({ roughHeal: 0, roughShield: 2 })
    })
})
