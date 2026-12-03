import { FUNNEL_DEFAULTS } from "../funnel/FunnelParameters"
import type { Positions } from "../funnel/FunnelParameters"
import type { TurnVariantName } from "../funnel/turnVariants"

/** How a cortex AI searches. */
export interface CortexParameters {
    /** The rows of cards, with their usables, looked at, at most: drawn at random past that. */
    readonly rows: number

    /** The candidates scored, at most, once every variant is made: drawn at random past that. */
    readonly candidates: number

    /** The best scored candidates played on a copy of the battle: 1 lets the network choose alone. */
    readonly finalists: number

    /** The candidates drawn at random among the others and played too, to learn from. */
    readonly explored: number

    readonly turnVariants: readonly TurnVariantName[]

    readonly positions: Positions

    /** How many levels of the AIs of the other units it calls to guess them, when nobody calls it. */
    readonly guessDepth: number
}

export const CORTEX_DEFAULTS: CortexParameters = {
    rows: 600,
    candidates: 350,
    finalists: 5,
    explored: 0,
    turnVariants: FUNNEL_DEFAULTS.turnVariants,
    positions: "simulated",
    guessDepth: 1,
}
