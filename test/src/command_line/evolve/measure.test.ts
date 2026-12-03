import { describe, expect, test } from "vitest"
import { DAMAGE_BONUS, difference, fitness, measureOf } from "@game/command_line/evolve"

describe("the note of a battle", () => {
    test("a battle won → 1 and the whole bonus", () => {
        expect(fitness({ outcome: "win", soft: false, foesLeft: 0 })).toBe(1 + DAMAGE_BONUS)
    })

    test("a battle given on points → its damage only", () => {
        expect(fitness({ outcome: "win", soft: true, foesLeft: 0.5 })).toBe(DAMAGE_BONUS / 2)
    })

    test("a battle lasted without a blow → nothing", () => {
        expect(fitness({ outcome: "timeout", soft: false, foesLeft: 1 })).toBe(0)
    })

    test("a foe healed past its start → no less than nothing", () => {
        expect(fitness({ outcome: "loss", soft: false, foesLeft: 1.5 })).toBe(0)
    })
})

describe("a measure of battles", () => {
    test("a battle given up → noted 0 and counted lost", () => {
        const measure = measureOf([{ outcome: "win", soft: false, foesLeft: 0 }, null])
        expect(measure.score).toBe((1 + DAMAGE_BONUS) / 2)
        expect(measure.wins).toBe(0.5)
        expect(measure.winrate).toBe(1)
        expect(measure.lost).toBe(1)
    })

    test("the same gap in every battle → no margin", () => {
        expect(difference([0, 1, 0], [1, 2, 1])).toEqual({ mean: 1, margin: 0 })
    })
})
