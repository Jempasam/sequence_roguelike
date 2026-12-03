import { describe, expect, test } from "vitest"
import { candidates, selected } from "@game/command_line/evolve"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"

const SELECTION = { elites: 2, floor: 0.05, rate: 1 }

describe("a generation of weights", () => {
    test("candidates drawn → the mean first, the others around it", () => {
        const drawn = candidates({ mean: [1, -2], spread: [0.5, 0.5] }, 4, new Rng(1))
        expect(drawn).toHaveLength(4)
        expect(drawn[0]).toEqual([1, -2])
        expect(drawn[1]).not.toEqual([1, -2])
    })

    test("a value without spread → the same for every candidate", () => {
        const drawn = candidates({ mean: [3], spread: [0] }, 5, new Rng(1))
        expect(drawn.map(([value]) => value)).toEqual([3, 3, 3, 3, 3])
    })

    test("two elites → the mean between them, the spread how far they are from it", () => {
        const next = selected({ mean: [0], spread: [1] }, [
            { values: [4], score: 0.9 }, { values: [-10], score: 0.1 }, { values: [6], score: 0.8 },
        ], SELECTION)
        expect(next.mean).toEqual([5])
        expect(next.spread).toEqual([1])
    })

    test("elites alike → the floor kept as spread", () => {
        const next = selected({ mean: [0], spread: [1] }, [
            { values: [2], score: 1 }, { values: [2], score: 1 },
        ], SELECTION)
        expect(next.spread).toEqual([0.05])
    })

    test("half the rate → halfway to the elites", () => {
        const next = selected({ mean: [0], spread: [1] }, [
            { values: [2], score: 1 }, { values: [2], score: 1 },
        ], { ...SELECTION, rate: 0.5 })
        expect(next.mean).toEqual([1])
        expect(next.spread).toEqual([0.5])
    })
})
