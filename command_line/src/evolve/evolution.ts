import type { Rng } from "@game/core-src/games/mecard/sim/base/Rng"

/** Where a search draws its candidates from, a place for each value tuned. Plain data, saved as it is. */
export interface Distribution {
    readonly mean: readonly number[]
    readonly spread: readonly number[]
}

/** Some values tried, and the note they got. */
export interface Scored {
    readonly values: readonly number[]
    readonly score: number
}

/** How a generation gives the next one. */
export interface Selection {
    /** How many of the best candidates the next generation is drawn around. */
    readonly elites: number

    /** The least spread a value keeps, so that the search never freezes. */
    readonly floor: number

    /** The share of the next distribution taken from the elites, the rest kept from the last one. */
    readonly rate: number
}

/** A draw of the normal law, of mean 0 and deviation 1. */
function normal(rng: Rng): number {
    return Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next())
}

/**
 * The candidates of a generation: the mean first, which tells how far the search has gone, the others drawn
 * around it.
 */
export function candidates({ mean, spread }: Distribution, count: number, rng: Rng): number[][] {
    const drawn = Array.from({ length: count - 1 }, () => {
        return mean.map((value, at) => value + spread[at] * normal(rng))
    })
    return [[...mean], ...drawn]
}

/**
 * The candidates of a generation drawn in opposite pairs, the mean first: each draw is tried on both sides of
 * the mean, so that the luck of the draws weighs less on where the search goes.
 */
export function mirrored({ mean, spread }: Distribution, pairs: number, rng: Rng): number[][] {
    const drawn = Array.from({ length: pairs }, () => {
        const step = mean.map((_, at) => spread[at] * normal(rng))
        return [1, -1].map(side => mean.map((value, at) => value + side * step[at]))
    })
    return [[...mean], ...drawn.flat()]
}

/** How a generation gives the next one, its best candidates weighing by their rank. */
export interface Recombination {
    /** How many of the best candidates the next generation is drawn around. */
    readonly parents: number

    /** The least spread a value keeps, so that the search never freezes. */
    readonly floor: number

    /** The share of the next mean, and of the next spread, taken from the parents. */
    readonly meanRate: number
    readonly spreadRate: number
}

/** What each of some parents weighs, the best first and the most, all of them adding up to 1. */
export function rankWeights(parents: number): number[] {
    const raw = Array.from({ length: parents }, (_, at) => Math.log(parents + 0.5) - Math.log(at + 1))
    const total = raw.reduce((sum, weight) => sum + weight, 0)
    return raw.map(weight => weight / total)
}

/**
 * The distribution of the next generation, drawn toward the best candidates by their rank. The spread is how
 * far they stand from the last mean, so it stays wide while the search is still moving.
 */
export function recombined(
    from: Distribution, scored: readonly Scored[], recombination: Recombination,
): Distribution {
    const { parents, floor, meanRate, spreadRate } = recombination
    const best = [...scored].sort((first, second) => second.score - first.score).slice(0, parents)
    const weights = rankWeights(best.length)
    const weighed = (value: (each: Scored) => number) => {
        return best.reduce((sum, each, rank) => sum + weights[rank] * value(each), 0)
    }
    const toward = (old: number, found: number, rate: number) => old + rate * (found - old)
    return {
        mean: from.mean.map((value, at) => toward(value, weighed(each => each.values[at]), meanRate)),
        spread: from.spread.map((value, at) => {
            const away = Math.sqrt(weighed(each => (each.values[at] - from.mean[at]) ** 2))
            return Math.max(floor, toward(value, away, spreadRate))
        }),
    }
}

/** The distribution of the next generation: moved toward the candidates with the best notes. */
export function selected(from: Distribution, scored: readonly Scored[], selection: Selection): Distribution {
    const { elites, floor, rate } = selection
    // THE SORT IS STABLE: OF TWO AS GOOD, THE FIRST DRAWN, THE MEAN BEFORE ALL, IS KEPT //
    const best = [...scored].sort((first, second) => second.score - first.score).slice(0, elites)
    const average = from.mean.map((_, at) => {
        return best.reduce((sum, each) => sum + each.values[at], 0) / best.length
    })
    const deviation = average.map((value, at) => {
        return Math.sqrt(best.reduce((sum, each) => sum + (each.values[at] - value) ** 2, 0) / best.length)
    })
    const toward = (old: number, found: number) => old + rate * (found - old)
    return {
        mean: from.mean.map((value, at) => toward(value, average[at])),
        spread: from.spread.map((value, at) => Math.max(floor, toward(value, deviation[at]))),
    }
}
