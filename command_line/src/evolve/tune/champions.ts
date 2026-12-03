import { SIGNALS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Signal, Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

/** Weights with a name, which a tuning may start from or has to beat. */
export interface Champion {
    readonly name: string
    readonly weights: Weights
}

/** The signals `CanBeGood` reads: the others are those of `SeemsGood`. */
const ROUGH: readonly Signal[] = [
    "damage", "heal", "shield", "summon", "status", "move", "reachClosed", "reachOpened",
    "roughCardSpent", "roughUsableUsed",
    "roughHeal", "roughShield",
    "roughDeadCard", "roughTree",
    "roughEarlyCare", "roughSummonEarly",
    "roughRedundantStatus",
]

/** The least a champion must differ from another on a weight for it to be searched whatever it changes. */
const APART = 0.1

/**
 * Weights saying the same choices, the anchor of each level at 1: `damage` for `CanBeGood`, `foeDamage` for
 * `SeemsGood`. Weights of different champions can then be compared and mixed.
 *
 * @throws When an anchor is not above 0, its level having no such writing.
 */
export function normalized(weights: Weights): Weights {
    return Object.fromEntries(SIGNALS.map(signal => {
        const anchor = weights[ROUGH.includes(signal) ? "damage" : "foeDamage"]
        if(anchor <= 0) throw new Error("An anchor weight must be above 0.")
        return [signal, weights[signal] / anchor]
    })) as Record<Signal, number>
}

/** The weights halfway between some, place by place. */
export function midpoint(sets: readonly Weights[]): Weights {
    return Object.fromEntries(SIGNALS.map(signal => {
        return [signal, sets.reduce((sum, weights) => sum + weights[signal], 0) / sets.length]
    })) as Record<Signal, number>
}

/** The signals on which some weights clearly differ. */
export function apart(sets: readonly Weights[]): Signal[] {
    return SIGNALS.filter(signal => {
        const values = sets.map(weights => weights[signal])
        return Math.max(...values) - Math.min(...values) > APART
    })
}

/** The champions a start names, `Hérisson` or `Hérisson+Renard`. */
export function parentsOf(champions: readonly Champion[], start: string): Champion[] {
    return start.split("+").map(name => {
        const champion = champions.find(each => each.name === name.trim())
        if(!champion) throw new Error(`No champion is named ${name}: ${champions.map(each => each.name)}.`)
        return champion
    })
}
