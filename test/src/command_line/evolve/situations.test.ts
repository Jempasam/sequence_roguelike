import { describe, expect, test } from "vitest"
import { rankingOf } from "@game/command_line/evolve"

describe("the ranking of the candidates", () => {
    test("the same battles → the mean of each", () => {
        expect(rankingOf([[1, 3], [2, 6]])).toEqual({ scores: [2, 4], left: 0 })
    })

    test("a battle given up by one → left out for all", () => {
        expect(rankingOf([[1, null], [2, 9]])).toEqual({ scores: [1, 2], left: 1 })
    })
})
