import { describe, expect, test } from "vitest"
import { RoughStatus } from "@game/core-src/games/mecard/sim/ai/subs/funnel/rules/RoughStatus"
import { RoughTempo } from "@game/core-src/games/mecard/sim/ai/subs/funnel/rules/RoughTempo"
import { BURN } from "@game/core-src/games/mecard/sim/status/subs/Burn"
import { POISONED } from "@game/core-src/games/mecard/sim/status/subs/Poison"

import { blockOf, effect, signalsOf, situationWith } from "./roughBlocks"

describe("RoughTempo", () => {
    const rule = new RoughTempo(situationWith({ allies: 1 }))
    const blow = blockOf({ foe: [effect({ damage: 2 })] })

    test("a usable before the first action → its care at full worth, a later blow told nothing", () => {
        const heal = blockOf({ self: { heal: 3 } }, false)
        expect(signalsOf(rule, heal, blow)).toEqual({ roughEarlyCare: 3 })
    })

    test("a body with an ally already there → worth less than a lone one", () => {
        const body = blockOf({ self: { summoned: 1 } })
        const alone = new RoughTempo(situationWith({ allies: 0 }))
        expect(signalsOf(alone, body)).toEqual({ roughSummonEarly: 1 })
        expect(signalsOf(rule, body)).toEqual({ roughSummonEarly: 0.5 })
    })
})

describe("RoughStatus", () => {
    const burn = blockOf({ foe: [effect({ statuses: [{ type: BURN, level: 1 }] })] })
    const poison = blockOf({ foe: [effect({ statuses: [{ type: POISONED, level: 1 }] })] })

    test("the same status put twice on the foes → one wasted", () => {
        expect(signalsOf(new RoughStatus(), burn, burn)).toEqual({ roughRedundantStatus: 1 })
    })

    test("two statuses of different kinds → none wasted", () => {
        expect(signalsOf(new RoughStatus(), burn, poison)).toEqual({})
    })

    test("a status on the foes and the same on our side → none wasted", () => {
        const ours = blockOf({ self: { statuses: [{ type: BURN, level: 1 }] } })
        expect(signalsOf(new RoughStatus(), burn, ours)).toEqual({})
    })
})
