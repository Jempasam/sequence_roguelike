import { SIGNALS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Signal, Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { BattleSave } from "@game/core-src/games/mecard/sim/save/battleSave"

import { NOTED } from "./arena"
import type { Table } from "./arena"

/**
 * The weights never searched, one for each level: multiplying all the weights of a level changes no choice,
 * so one of them is held where it is.
 */
export const ANCHORS: readonly Signal[] = ["damage", "foeDamage"]

/** The least share of the choices a weight must change to be searched. */
export const THRESHOLD = 0.03

/** The most weights searched. */
export const MOST = 18

/** How many situations of each noted suite the weights are tried on. */
const SITUATIONS = 108

/** The least share of the choices a weight must change to be searched when the champions differ on it. */
const FORCED_THRESHOLD = 0.01

/** What a screening found: the share of the choices each weight changes, and those worth searching. */
export interface Screened {
    readonly signals: readonly Signal[]
    readonly shares: Readonly<Partial<Record<Signal, number>>>

    /** The weights the search starts from, and those they were made of. */
    readonly base: Weights
    readonly parents: readonly Weights[]
}

/** Where a screening looks from. */
export interface Start {
    /** The weights the others are tried around. */
    readonly base: Weights

    /** The weights the base was made of, if any. */
    readonly parents: readonly Weights[]

    /** The signals searched as soon as they change a few choices, those the champions differ on. */
    readonly forced: readonly Signal[]
}

/** The two values a weight is tried at, far from its own: gone and tripled, or 1 and -1 for one of 0. */
export function triedValues(value: number): readonly [number, number] {
    return value === 0 ? [1, -1] : [0, 3 * value]
}

/** The share of the situations where two sets of choices differ, among those both decided. */
export function changedShare(base: readonly (string|null)[], other: readonly (string|null)[]): number {
    let both = 0
    let differ = 0
    base.forEach((choice, at) => {
        if(choice === null || other[at] === null) return
        both++
        if(choice !== other[at]) differ++
    })
    return differ / Math.max(1, both)
}

/**
 * The weights changing enough choices to be learned, those changing the most first. A weight without a share
 * was not looked at, so it is never learned, whatever the threshold.
 */
export function learnable(
    shares: Screened["shares"], threshold: number = THRESHOLD, most: number = MOST,
): Signal[] {
    return SIGNALS
        .filter(signal => {
            const share = shares[signal]
            return !ANCHORS.includes(signal) && share !== undefined && share >= threshold
        })
        .sort((first, second) => shares[second]! - shares[first]!)
        .slice(0, most)
}

/**
 * Tell how many of the choices made in battles written down each weight changes.
 *
 * @param only - The weights looked at, all of them but the anchors when not told: a tuning goes by batches
 * when there are more of them than are searched at once.
 * @param threshold - The least share of the choices a weight must change to be searched.
 */
export async function screen(
    table: Table, { base: from, parents, forced }: Start, write: (line: string) => void,
    only: readonly Signal[]|null = null, threshold: number = THRESHOLD,
): Promise<Screened> {
    const pool = SIGNALS.filter(signal => {
        return !ANCHORS.includes(signal) && (only === null || only.includes(signal))
    })
    // THE SITUATIONS //
    const photos = await Promise.all(NOTED.flatMap(suite => {
        const rows = table.rows[suite]
        return Array.from({ length: SITUATIONS }, (_, at) => table.pool.play<"photo">({
            kind: "photo", weights: from, suite, draw: "screen", seed: at,
            row: rows[at % rows.length], game: Math.floor(at / rows.length),
        }))
    }))
    const situations: BattleSave[] = photos.filter(each => each !== null)
    write(`${situations.length} situations, solo et équipe, contre monstres et en duel`)

    // THE CHOICES //
    const choices = (weights: Weights) => Promise.all(situations.map((situation, seed) => {
        return table.pool.play<"choice">({ kind: "choice", weights, situation, seed })
    }))
    const base = await choices(from)
    const shares: Partial<Record<Signal, number>> = {}
    await Promise.all(pool.map(async signal => {
        const changed = await Promise.all(triedValues(from[signal]).map(async value => {
            return changedShare(base, await choices({ ...from, [signal]: value }))
        }))
        shares[signal] = Math.max(...changed)
    }))

    // THE VERDICT //
    const found = learnable(shares, threshold)
    const added = forced.filter(signal => {
        return pool.includes(signal) && !found.includes(signal) && shares[signal]! >= FORCED_THRESHOLD
    })
    const signals = [...found, ...added]
    write("poids : part des décisions changées au plus")
    for(const signal of [...pool].sort((first, second) => (shares[second] ?? 0) - (shares[first] ?? 0))){
        const kept = signals.includes(signal) ? "cherché" : "fixe"
        write(`  ${signal} : ${(100 * shares[signal]!).toFixed(1)} % (${kept})`)
    }
    write(`${signals.length} poids cherchés ; ancres fixes : ${ANCHORS.join(", ")}`)
    return { signals, shares, base: from, parents }
}
