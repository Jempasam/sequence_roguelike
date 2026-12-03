import type { CortexTrials } from "./CortexAi"
import type { CortexChain, ShownCard } from "./encoding"

/** A card of a record, as the training reads it. */
export interface RecordedCard {
    readonly key: string
    readonly parts: readonly string[]
    readonly features: ArrayLike<number>
    readonly token: number
}

/** A decision written down to learn from: its situation, and how the chains played went. */
export interface CortexRecord {
    /** What tells the decisions of a battle from those of another. */
    readonly battle: string

    readonly units: readonly ArrayLike<number>[]
    readonly reserve: readonly number[]
    readonly cards: readonly RecordedCard[]
    readonly shown: readonly ShownCard[]
    readonly chains: readonly CortexChain[]
    readonly values: readonly number[]
}

/** The record of the trials of a decision, see recordBytes.ts for how it is written. */
export function recordOf(battle: string, { situation, values }: CortexTrials): CortexRecord {
    const { units, reserve, cards, shown, chains } = situation
    return { battle, units, reserve, cards, shown, chains, values }
}
