import { describe, expect, test } from "vitest"
import { linesOf, reportOf, retired, startingState } from "@game/command_line/evolve"
import type { SearchState } from "@game/command_line/evolve"
import { DEFAULT_WEIGHTS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

/** A search over some weights that ended with these means and spreads. */
function searched(mean: number[], spread: number[]): SearchState {
    return { ...startingState(["heal", "roughTree"], DEFAULT_WEIGHTS), mean, spread, generation: 40 }
}

describe("the report of a search", () => {
    test("a weight near 0 with its spread shrunk → settled at 0, the other not", () => {
        const lines = linesOf(searched([0.02, 0.8], [0.05, 0.05]))
        expect(lines.map(line => line.zero)).toEqual([true, false])
    })

    test("a weight near 0 still spread wide → not settled", () => {
        expect(linesOf(searched([0.01, 0.8], [0.4, 0.05]))[0].zero).toBe(false)
    })

    test("a weight settled at 0 by one search only → not retired", () => {
        const first = searched([0.02, 0.8], [0.05, 0.05])
        const second = searched([0.6, 0.8], [0.05, 0.05])
        expect(retired([first])).toEqual(["heal"])
        expect(retired([first, second])).toEqual([])
    })

    test("a weight settled at 0 by two searches → retired, and told so", () => {
        const first = searched([0.02, 0.8], [0.05, 0.05])
        const second = searched([-0.03, 0.9], [0.1, 0.05])
        expect(retired([first, second])).toEqual(["heal"])
        expect(reportOf([first, second]).join("\n")).toContain("à mettre à 0 : heal")
    })
})
