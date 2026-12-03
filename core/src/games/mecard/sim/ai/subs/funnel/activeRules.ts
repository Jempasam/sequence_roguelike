import type { Signal, Weights } from "./FunnelParameters"
import type { Rule } from "./Rule"

/** A heuristic and the signals it gives. */
export type Ruled = readonly [rule: Rule, signals: readonly Signal[]]

/**
 * The rules that give a signal weighing something. The others add 0 to every score: left out, they change no
 * choice and cost nothing, which is how a heuristic whose weights went to 0 is retired.
 */
export function activeRules(ruled: readonly Ruled[], weights: Weights): Rule[] {
    return ruled
        .filter(([, signals]) => signals.some(signal => weights[signal] !== 0))
        .map(([rule]) => rule)
}
