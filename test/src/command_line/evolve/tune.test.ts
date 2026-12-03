import { describe, expect, test } from "vitest"
import {
    apart, averaged, changedShare, combinedRanking, fightsAt, finalistsOf, learnable, meansOf, midpoint,
    mirrored, normalized, parentsOf, previousWeights, rankWeights, recombined, startingState, triedValues,
    verdictOf, weightsOf,
} from "@game/command_line/evolve"
import type { Played } from "@game/command_line/evolve"
import { DEFAULT_WEIGHTS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"

describe("the screening of the weights", () => {
    test("a weight → tried gone and tripled", () => {
        expect(triedValues(0.5)).toEqual([0, 1.5])
    })

    test("a weight of 0 → tried at 1 and -1", () => {
        expect(triedValues(0)).toEqual([1, -1])
    })

    test("choices compared → the share that differ among those both made", () => {
        expect(changedShare(["a", "b", null, "c"], ["a", "x", "y", null])).toBe(0.5)
    })

    test("shares → the weights changing enough, the most first, never an anchor", () => {
        const shares = { damage: 1, heal: 0.01, status: 0.2, move: 0.5 }
        expect(learnable(shares, 0.03, 5)).toEqual(["move", "status"])
        expect(learnable(shares, 0.03, 1)).toEqual(["move"])
    })

    test("no threshold → every weight looked at, none of the others", () => {
        expect(learnable({ heal: 0, move: 0.5 }, 0)).toEqual(["move", "heal"])
    })
})

describe("the search", () => {
    test("pairs drawn → the mean first, each pair on both sides of it", () => {
        const [mean, first, second] = mirrored({ mean: [1], spread: [0.5] }, 1, new Rng(1))
        expect(mean).toEqual([1])
        expect(first[0] + second[0]).toBeCloseTo(2)
        expect(first[0]).not.toBe(1)
    })

    test("parents → weighing less as their rank grows, all of them 1", () => {
        const weights = rankWeights(3)
        expect(weights[0]).toBeGreaterThan(weights[1])
        expect(weights[1]).toBeGreaterThan(weights[2])
        expect(weights.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1)
    })

    test("a parent far from the mean → the mean on it, the spread as wide as the way there", () => {
        const next = recombined({ mean: [0], spread: [1] }, [
            { values: [-2], score: 0.1 }, { values: [4], score: 0.9 },
        ], { parents: 1, floor: 0.05, meanRate: 1, spreadRate: 1 })
        expect(next.mean).toEqual([4])
        expect(next.spread).toEqual([4])
    })

    test("a search going on → more battles for each candidate, up to a most", () => {
        expect(fightsAt(0)).toBe(40)
        expect(fightsAt(0.5)).toBe(80)
        expect(fightsAt(2)).toBe(120)
    })

    test("values searched → put over the default weights", () => {
        expect(weightsOf(["move"], [3])).toEqual({ ...DEFAULT_WEIGHTS, move: 3 })
    })
})

describe("the race of the finalists", () => {
    test("sets of values → their mean place by place", () => {
        expect(averaged([[1, 4], [3, 8]])).toEqual([2, 6])
    })

    test("a cost weighed by an older search → counting for both levels", () => {
        const weights = previousWeights({ signals: ["cardSpent", "gone"], mean: [-0.4, 7] })
        expect(weights.cardSpent).toBe(-0.4)
        expect(weights.roughCardSpent).toBe(-0.4)
        expect(weights.usableUsed).toBe(DEFAULT_WEIGHTS.usableUsed)
    })

    test("a search not started → no mean running", () => {
        expect(meansOf(startingState(["move"]))).toEqual([])
    })

    test("means alike → running once, under the first name", () => {
        const state = { ...startingState(["move"]), mean: [1], means: [[1], [1]] }
        expect(finalistsOf(meansOf(state)).map(each => each.name)).toEqual(["dernière moyenne"])
    })

    test("a search from other weights → those it does not search kept in its means", () => {
        const base = { ...DEFAULT_WEIGHTS, heal: 4 }
        const state = { ...startingState(["move"], base), mean: [1], means: [[1]] }
        expect(meansOf(state)[0].weights).toEqual({ ...base, move: 1 })
    })
})

describe("the champions", () => {
    test("weights written again → each anchor at 1, each level divided by its own", () => {
        const found = normalized({ ...DEFAULT_WEIGHTS, damage: 0.5, shield: 1, foeDamage: 2, foeKill: 4 })
        expect([found.damage, found.shield, found.foeDamage, found.foeKill]).toEqual([1, 2, 1, 2])
    })

    test("two champions → halfway between them, the weights they differ on told apart", () => {
        const first = { ...DEFAULT_WEIGHTS, move: 1 }
        const second = { ...DEFAULT_WEIGHTS, move: 3 }
        expect(midpoint([first, second]).move).toBe(2)
        expect(apart([first, second])).toEqual(["move"])
    })

    test("a start naming champions → those, in its order", () => {
        const champions = ["a", "b"].map(name => ({ name, weights: DEFAULT_WEIGHTS }))
        expect(parentsOf(champions, "b+a").map(each => each.name)).toEqual(["b", "a"])
    })

    test("parents apart → the search spread as wide as half their gap, little where they agree", () => {
        const parents = [{ ...DEFAULT_WEIGHTS, move: 0 }, { ...DEFAULT_WEIGHTS, move: 3 }]
        const { spread } = startingState(["move", "endFacing"], midpoint(parents), parents)
        expect(spread).toEqual([1.5, 0.15])
    })
})

describe("the note over several suites", () => {
    const won: Played = { outcome: "win", soft: false, foesLeft: 0 }
    const lost: Played = { outcome: "loss", soft: false, foesLeft: 1 }

    test("a suite won and a suite lost → the mean of the two", () => {
        expect(combinedRanking([[[won], [lost]], [[lost], [lost]]])).toEqual({ scores: [0.625, 0], left: 0 })
    })

    test("suites weighing 3 and 1 → the note of the first counting three times that of the second", () => {
        const scores = combinedRanking([[[won], [lost]], [[lost], [won]]], [3, 1]).scores
        const equal = combinedRanking([[[won], [lost]], [[lost], [won]]]).scores
        expect(scores[0]).toBeGreaterThan(scores[1])
        expect(equal[0]).toBeCloseTo(equal[1])
    })

    test("a battle given up by one → left out for all", () => {
        expect(combinedRanking([[[won, lost]], [[null, won]]])).toEqual({ scores: [0, 1.25], left: 1 })
    })
})

describe("the verdict", () => {
    test("a gain beyond its margin → adopted", () => {
        const gain = { mean: 0.02, margin: 0.01 }
        expect(verdictOf(gain, gain).adopted).toBe(true)
    })

    test("a gain within its margin → refused", () => {
        const gain = { mean: 0.005, margin: 0.01 }
        expect(verdictOf(gain, gain).adopted).toBe(false)
    })

    test("a team suite losing more than tolerated → refused although the solo ones win", () => {
        const gain = { mean: 0.05, margin: 0.005 }
        const losing = { mean: -0.03, margin: 0.005 }
        expect(verdictOf(gain, gain, [gain, gain]).adopted).toBe(true)
        expect(verdictOf(gain, gain, [losing, gain]).adopted).toBe(false)
    })

    test("a team suite weighing less → the overall gain weighed by the shares", () => {
        const verdict = verdictOf({ mean: 0.04, margin: 0 }, { mean: 0.04, margin: 0 }, [
            { mean: -0.008, margin: 0 }, { mean: -0.008, margin: 0 },
        ])
        expect(verdict.overall.mean).toBeCloseTo((3 * 0.04 + 3 * 0.04 + 0.008 * -1 + -0.008) / 8)
    })

    test("a suite losing more than tolerated → refused", () => {
        const verdict = verdictOf({ mean: 0.05, margin: 0.005 }, { mean: -0.02, margin: 0.005 })
        expect(verdict.overall.mean).toBeCloseTo(0.015)
        expect(verdict.adopted).toBe(false)
    })
})
