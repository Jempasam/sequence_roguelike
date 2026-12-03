import type { Signal } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

import type { SearchState } from "./search"

/** The most a weight may be, in absolute value, to be said to have gone to 0. */
export const ZERO = 0.05

/** The most spread a search may have left on a weight for it to be said settled. */
export const SETTLED = 0.15

/** What a search found of a weight. */
export interface Line {
    readonly signal: Signal
    readonly start: number
    readonly mean: number
    readonly spread: number

    /** Is it settled at 0? */
    readonly zero: boolean
}

/** What a search found of each weight it looked for. */
export function linesOf(state: SearchState): Line[] {
    return state.signals.map((signal, at) => {
        const mean = state.mean[at]
        const spread = state.spread[at]
        const zero = Math.abs(mean) <= ZERO && spread <= SETTLED
        return { signal, start: state.base[signal], mean, spread, zero }
    })
}

/** The weights settled at 0 by every search told, those to retire. */
export function retired(searches: readonly SearchState[]): Signal[] {
    const [first, ...others] = searches.map(linesOf)
    if(!first) return []
    const settled = (lines: readonly Line[], signal: Signal) => {
        return lines.find(each => each.signal === signal)?.zero
    }
    return first
        .filter(({ signal, zero }) => zero && others.every(lines => settled(lines, signal)))
        .map(line => line.signal)
}

/** The lines telling what the searches found, and which weights to retire. */
export function reportOf(searches: readonly SearchState[]): string[] {
    const [state] = searches
    if(!state) return []
    const gone = retired(searches)
    const lines = [`${state.generation} générations, ${searches.length} recherche(s) lue(s)`]
    lines.push("poids : départ -> moyenne ± dispersion")
    for(const { signal, start, mean, spread, zero } of linesOf(state)){
        const verdict = gone.includes(signal) ? "RETIRER" : zero ? "à confirmer sur une autre graine" : "garder"
        lines.push(`  ${signal} : ${start.toFixed(2)} -> ${mean.toFixed(2)} ±${spread.toFixed(2)} (${verdict})`)
    }
    lines.push(gone.length === 0 ? "aucun poids à retirer" : `à mettre à 0 : ${gone.join(", ")}`)
    return lines
}
