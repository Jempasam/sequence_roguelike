import type { Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

/** The note of some weights on each battle of a trial, none for one given up. */
export type Trial = (weights: Weights) => Promise<readonly (number|null)[]>

/** How the candidates of a generation are noted. */
export interface Scoring {
    /** How many battles each candidate plays, told to the user. */
    readonly told: string

    /**
     * Make ready what the candidates of a generation are noted on, the same battles for all of them.
     *
     * @param mean - The weights the search stands at, which may play to prepare them.
     */
    prepare(mean: Weights, generation: number): Promise<Trial>
}

/** The note of each candidate, and how many battles were left out. */
export interface Ranking {
    readonly scores: number[]
    readonly left: number
}

/**
 * The mean note of each candidate over the battles all of them played: one given up by any is left out for
 * all, so that none gains by it.
 *
 * @param notes - For each candidate, its note on each battle.
 */
export function rankingOf(notes: readonly (readonly (number|null)[])[]): Ranking {
    const battles = notes[0]?.length ?? 0
    const kept = Array.from({ length: battles }, (_, at) => at).filter(at => {
        return notes.every(each => each[at] !== null)
    })
    const scores = notes.map(each => {
        return kept.reduce((sum, at) => sum + each[at]!, 0) / Math.max(1, kept.length)
    })
    return { scores, left: battles - kept.length }
}
