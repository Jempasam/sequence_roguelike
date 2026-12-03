import { describe, expect, test } from "vitest"
import { SMART_VARIANTS } from "@game/core-src/games/mecard/sim/ai/catalog"
import { notationOf } from "@game/core-src/games/mecard/sim/ai/LookaheadAi"
import { rulesOf, STANDARD_NOTATION } from "@game/core-src/games/mecard/sim/evaluation/notation"
import { Spotting } from "@game/core-src/games/mecard/sim/evaluation/subs/Spotting"

describe("notation", () => {
    test("smart8 → the standard notation", () => {
        expect(notationOf(SMART_VARIANTS.smart8)).toEqual(STANDARD_NOTATION)
    })

    test("the standard notation → counts the enemies seen", () => {
        expect(rulesOf(STANDARD_NOTATION).some(rule => rule instanceof Spotting)).toBe(true)
    })

    test("nothing to weigh → no rule", () => {
        const bare = notationOf({
            heuristics: false, prune: false, local: false, durations: false, spotting: 0,
        })
        expect(rulesOf(bare)).toEqual([])
    })
})
