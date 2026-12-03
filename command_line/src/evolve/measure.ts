import { fitness } from "./fitness"
import type { Played } from "./game"

/** What a set of battles gave to some weights. A battle given up is none. */
export interface Measure {
    /** The mean note of the battles, those given up noted 0. */
    readonly score: number

    /** The share of the battles won before they timed out. */
    readonly wins: number

    /** The winrate as `sim` counts it with its soft win: timeouts nobody was given are left out. */
    readonly winrate: number

    /** How many battles were given up. */
    readonly lost: number
}

export function measureOf(battles: readonly (Played|null)[]): Measure {
    const played = battles.filter(each => each !== null)
    const total = Math.max(1, battles.length)
    const decided = played.filter(each => each.outcome !== "timeout")
    return {
        score: played.reduce((sum, each) => sum + fitness(each), 0) / total,
        wins: played.filter(each => each.outcome === "win" && !each.soft).length / total,
        winrate: decided.filter(each => each.outcome === "win").length / Math.max(1, decided.length),
        lost: battles.length - played.length,
    }
}

/** How far a value moved between two plays of the same battles, with its 95 % margin. */
export interface Difference {
    readonly mean: number
    readonly margin: number
}

/** The difference between two lists of values taken battle by battle: the same battles, so luck cancels. */
export function difference(before: readonly number[], after: readonly number[]): Difference {
    const gaps = before.map((value, at) => after[at] - value)
    const count = Math.max(1, gaps.length)
    const mean = gaps.reduce((sum, gap) => sum + gap, 0) / count
    const variance = gaps.reduce((sum, gap) => sum + (gap - mean) ** 2, 0) / Math.max(1, count - 1)
    return { mean, margin: 1.96 * Math.sqrt(variance / count) }
}
