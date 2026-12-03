import { describe, expect, test } from "vitest"
import { measureItem } from "@game/core-src/games/mecard/sim/consequence/subs/item/measureItem"
import { STICKY_SOLES, TORERO_CAPE } from "@game/core-src/games/mecard/sim/item/subs/combat/Reflexes"

describe("measureItem", () => {
    test("sticky soles → a shove goes less far", () => {
        const shove = measureItem(STICKY_SOLES).reactions.find(each => each.stimulus === "shove")
        expect(shove?.displacesHolder).toBe(true)
    })

    test("a torero cape → who passes by is stunned", () => {
        const passing = measureItem(TORERO_CAPE).reactions.find(each => each.stimulus === "passing")
        expect(passing?.retaliates).toBe(true)
    })
})
