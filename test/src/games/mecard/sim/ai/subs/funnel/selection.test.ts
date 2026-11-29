import { describe, expect, test } from "vitest"
import { best, keep, sample } from "@game/core-src/games/mecard/sim/ai/subs/funnel/selection"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"

describe("keep", () => {
    test("a candidate holding only thanks to one left out → left out too", () => {
        const kept = keep([1, 2, 3], (each, left) => each === 1 ? false : each === 2 ? left.includes(1) : true)
        expect(kept).toEqual([3])
    })
})

describe("best", () => {
    test("no more candidates than places → all kept, the judge never asked", () => {
        let asked = 0
        const kept = best([3, 1, 2], each => { asked++; return each }, 3, new Rng(1))
        expect(kept).toEqual([3, 1, 2])
        expect(asked).toBe(0)
    })

    test("more candidates than places → the best, the best first", () => {
        expect(best([3, 1, 4, 2], each => each, 2, new Rng(1))).toEqual([4, 3])
    })

    test("many ties → the first of a stable sort of the candidates as drawn", () => {
        const candidates = Array.from({ length: 200 }, (_, at) => at)
        const drawn = [...candidates]
        new Rng(1).shuffle(drawn)
        const sorted = drawn.sort((first, second) => second % 7 - first % 7)
        for(const count of [0, 1, 13, 199]){
            expect(best(candidates, each => each % 7, count, new Rng(1))).toEqual(sorted.slice(0, count))
        }
    })

    test("several ranks → compared one after the other", () => {
        const ranked = best([[1, 0], [1, 5], [0, 9]], each => each, 2, new Rng(1))
        expect(ranked).toEqual([[1, 5], [1, 0]])
    })

    test("a full group → passed over for the next one", () => {
        const kept = best([9, 8, 7, 2], each => each, 2, new Rng(1), {
            group: each => each > 5 ? "big" : "small", perGroup: 1,
        })
        expect(kept).toEqual([9, 2])
    })

    test("places left once every group is full → the best of those passed over", () => {
        const kept = best([9, 8, 7, 2], each => each, 3, new Rng(1), {
            group: each => each > 5 ? "big" : "small", perGroup: 1,
        })
        expect(kept).toEqual([9, 2, 8])
    })
})

describe("sample", () => {
    test("more candidates than the number → that many, each once", () => {
        const drawn = sample([1, 2, 3, 4, 5], 3, new Rng(1))
        expect(new Set(drawn).size).toBe(3)
    })

    test("no limit → all of them, in their order", () => {
        expect(sample([1, 2, 3], Infinity, new Rng(1))).toEqual([1, 2, 3])
    })
})
