import { DEFAULT_WEIGHTS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Signal, Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"

import { mirrored, recombined } from "../evolution"
import type { Distribution, Recombination } from "../evolution"

import { battlesOf, combinedRanking, NOTED, SHARES } from "./arena"
import type { Table } from "./arena"

/** How many pairs of candidates a generation draws around its mean. */
const PAIRS = 10

const RECOMBINATION: Recombination = { parents: 7, floor: 0.05, meanRate: 0.7, spreadRate: 0.3 }

/** The battles a candidate plays as the search starts, and as it ends when no other number is asked. */
const FIRST_FIGHTS = 160
export const LAST_FIGHTS = 480

/** A search as its file keeps it. */
export interface SearchState extends Distribution {
    readonly signals: readonly Signal[]

    /** The weights the search started from, those it does not search kept as they are there. */
    readonly base: Weights
    readonly generation: number

    /** The mean after each generation. */
    readonly means: readonly (readonly number[])[]

    /** The note of the mean as each generation started, each on its own battles. */
    readonly history: readonly number[]

    /** The seconds spent searching, in all its runs. */
    readonly elapsed: number

    /** How many battles of each suite were drawn: the next generation plays the ones after. */
    readonly fights: number
}

/**
 * A search of some weights, standing where it starts from.
 *
 * @param base - The weights it starts from, the defaults when not told.
 * @param parents - Those the start was made of, if any: the search then spreads as wide as they stand apart,
 * and little where they agree.
 */
export function startingState(
    signals: readonly Signal[], base: Weights = DEFAULT_WEIGHTS, parents: readonly Weights[] = [],
): SearchState {
    const mean = signals.map(signal => base[signal])
    const spread = signals.map((signal, at) => {
        if(parents.length === 0) return Math.max(0.3, Math.abs(mean[at]) * 0.7)
        const values = parents.map(weights => weights[signal])
        const gap = Math.max(...values) - Math.min(...values)
        return Math.max(0.15, Math.abs(mean[at]) * 0.35, gap / 2)
    })
    return { signals, base, mean, spread, generation: 0, means: [], history: [], elapsed: 0, fights: 0 }
}

/** How many battles a candidate plays in each suite, from the share of the search already spent. */
export function fightsAt(progress: number, last: number = LAST_FIGHTS): number {
    const share = Math.min(1, Math.max(0, progress))
    return Math.round((FIRST_FIGHTS + share * (last - FIRST_FIGHTS)) / NOTED.length)
}

/** Some weights, the default ones when not told, those searched replaced by some values. */
export function weightsOf(
    signals: readonly Signal[], values: readonly number[], base: Weights = DEFAULT_WEIGHTS,
): Weights {
    const found = Object.fromEntries(signals.map((signal, at) => [signal, values[at]]))
    return { ...base, ...found }
}

/** How long a run of a search may go on, and the search it is part of. */
export interface SearchBudget {
    /** When this run must have ended, as `Date.now` counts. */
    readonly deadline: number

    /** The seconds of all the runs of the search, which the battles of a candidate grow along. */
    readonly total: number

    /** The battles a candidate plays as the search ends. */
    readonly lastFights: number
    readonly seed: number
}

/** Go on with a search until its run has no time for one more generation, keeping each as it ends. */
export async function search(
    table: Table, from: SearchState, { deadline, total, lastFights, seed }: SearchBudget,
    save: (state: SearchState) => void, write: (line: string) => void,
): Promise<SearchState> {
    let state = from
    /** The seconds a battle took in the last generation, none before the first. */
    let pace: number|null = null
    for(;;){
        const perSuite = fightsAt(state.elapsed / total, lastFights)
        const battles = (2 * PAIRS + 1) * NOTED.length * perSuite
        if(Date.now() + (pace ?? 0) * battles * 1000 >= deadline) return state

        const started = Date.now()
        const number = state.generation + 1
        const drawn = mirrored(state, PAIRS, new Rng(seed + number * 1_000_003))
        const played = await Promise.all(drawn.map(values => Promise.all(NOTED.map(suite => {
            const weights = weightsOf(state.signals, values, state.base)
            return battlesOf(table, weights, suite, "search", state.fights, perSuite)
        }))))
        const { scores, left } = combinedRanking(played, SHARES)
        const scored = drawn.map((values, at) => ({ values, score: scores[at] }))
        const next = recombined(state, scored, RECOMBINATION)
        const seconds = (Date.now() - started) / 1000
        pace = seconds / battles
        state = {
            ...state,
            ...next,
            generation: number,
            means: [...state.means, next.mean],
            history: [...state.history, scores[0]],
            elapsed: state.elapsed + seconds,
            fights: state.fights + perSuite,
        }
        save(state)

        const average = scores.reduce((sum, score) => sum + score, 0) / scores.length
        write(`génération ${number} : ${NOTED.length * perSuite} combats par candidat, `
            + `moyenne ${scores[0].toFixed(3)}, meilleur ${Math.max(...scores).toFixed(3)}, `
            + `population ${average.toFixed(3)}, ${left} abandon(s), ${seconds.toFixed(0)} s`)
    }
}
