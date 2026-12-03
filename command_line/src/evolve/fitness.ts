import type { FightResult } from "../sim/fight"

/** What the whole life of the foes taken away adds to the note of a battle. */
export const DAMAGE_BONUS = 0.25

/**
 * The note of a battle for the allies: 1 when it is won, plus a bonus for the share of their life the foes
 * lost. A battle given on points is no win, and lasting earns nothing: running away after a blow would pay
 * otherwise.
 */
export function fitness({ outcome, soft, foesLeft }: Pick<FightResult, "outcome"|"soft"|"foesLeft">): number {
    const won = outcome === "win" && !soft ? 1 : 0
    return won + DAMAGE_BONUS * Math.max(0, 1 - foesLeft)
}
