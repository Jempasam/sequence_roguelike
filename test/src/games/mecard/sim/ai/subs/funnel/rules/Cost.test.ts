import { describe, expect, test } from "vitest"
import { Cost } from "@game/core-src/games/mecard/sim/ai/subs/funnel/rules/Cost"
import { Tally } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Tally"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"

describe("Cost", () => {
    const unit = { unlimited: [] } as unknown as Unit
    const chain = { cards: [SLASH, SLASH], usables: [0] }

    test("the signals of a level → its costs counted in them alone", () => {
        const tally = new Tally()
        new Cost(unit, { cards: "roughCardSpent", usables: "roughUsableUsed" }).end(null, null, chain, tally)
        expect(tally.signals()).toEqual({ roughCardSpent: 2, roughUsableUsed: 1 })
    })
})
