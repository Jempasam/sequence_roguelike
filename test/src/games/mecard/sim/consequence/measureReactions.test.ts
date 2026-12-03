import { describe, expect, test } from "vitest"
import { DODGE_CARD } from "@game/core-src/games/mecard/sim/card/subs/combat/DodgeCard"
import { PUSH } from "@game/core-src/games/mecard/sim/card/subs/combat/Push"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { measureBlock } from "@game/core-src/games/mecard/sim/consequence/subs/card/measureBlock"

describe("the reactions of a card", () => {
    test("a dodge → a blow cancelled, once", () => {
        const { reactions } = measureBlock([DODGE_CARD])
        const blow = reactions.find(each => each.stimulus === "blow:front:physical")
        expect(blow?.cancels).toBe(true)
        expect(blow?.charges).toBe(1)
    })

    test("a dodge → elemental damage not answered", () => {
        const { reactions } = measureBlock([DODGE_CARD])
        expect(reactions.some(each => each.stimulus === "blow:front:elemental")).toBe(false)
    })

    test("a step, which gives nothing → no reaction measured", () => {
        expect(measureBlock([STEP]).reactions).toEqual([])
    })

    test("a push → a shock more against a pillar", () => {
        expect(measureBlock([PUSH]).foe.some(effect => effect.slam > 0)).toBe(true)
    })
})
