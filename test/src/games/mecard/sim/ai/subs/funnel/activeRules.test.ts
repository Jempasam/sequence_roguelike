import { describe, expect, test } from "vitest"
import { activeRules } from "@game/core-src/games/mecard/sim/ai/subs/funnel/activeRules"
import type { Ruled } from "@game/core-src/games/mecard/sim/ai/subs/funnel/activeRules"
import { DEFAULT_WEIGHTS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Rule } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Rule"

describe("activeRules", () => {
    const rule = (): Rule => ({ start: () => null, read: () => null, end: () => {} })
    const [damage, idle, both] = [rule(), rule(), rule()]
    const ruled: Ruled[] = [[damage, ["damage"]], [idle, ["idleTurn"]], [both, ["idleTurn", "heal"]]]

    test("a rule whose signals all weigh nothing → left out", () => {
        expect(activeRules(ruled, DEFAULT_WEIGHTS)).toEqual([damage, both])
        expect(activeRules(ruled, DEFAULT_WEIGHTS)).not.toContain(idle)
    })

    test("a signal given a weight → its rule read again", () => {
        expect(activeRules(ruled, { ...DEFAULT_WEIGHTS, idleTurn: -0.5 })).toEqual([damage, idle, both])
    })

    test("a rule with one signal weighing something among others weighing nothing → kept", () => {
        const weights = { ...DEFAULT_WEIGHTS, damage: 0, heal: 1 }
        expect(activeRules(ruled, weights)).toEqual([both])
    })
})
