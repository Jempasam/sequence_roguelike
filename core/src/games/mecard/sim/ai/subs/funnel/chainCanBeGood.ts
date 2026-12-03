import type { Unit } from "../../../battle/Unit"

import { activeRules } from "./activeRules"
import type { Ruled } from "./activeRules"
import type { Blocks } from "./blocks"
import type { Candidate } from "./candidates"
import type { Weights } from "./FunnelParameters"
import { CardValue } from "./rules/CardValue"
import { Cost } from "./rules/Cost"
import { Reach } from "./rules/Reach"
import { RoughCare } from "./rules/RoughCare"
import { RoughStatus } from "./rules/RoughStatus"
import { RoughTempo } from "./rules/RoughTempo"
import { Synergy } from "./rules/Synergy"
import type { Situation } from "./situation"
import { Walk } from "./walk"

/**
 * Reads candidates with the heuristics that see no geometry: how far the foes are, what each side has. Those
 * whose signals all weigh nothing are left out.
 */
export function canBeGoodWalk(unit: Unit, weights: Weights, blocks: Blocks, situation: Situation): Walk {
    const ruled: Ruled[] = [
        [new CardValue(), ["damage", "heal", "shield", "summon", "status", "move"]],
        [new Reach(), ["reachClosed", "reachOpened"]],
        [new RoughCare(situation), ["roughHeal", "roughShield"]],
        [new Synergy(), ["roughTree", "roughDeadCard"]],
        [new RoughTempo(situation), ["roughEarlyCare", "roughSummonEarly"]],
        [new RoughStatus(), ["roughRedundantStatus"]],
        [new Cost(unit, { cards: "roughCardSpent", usables: "roughUsableUsed" }),
            ["roughCardSpent", "roughUsableUsed"]],
    ]
    return new Walk(activeRules(ruled, weights), weights, blocks)
}

/** May a chain be good, whatever the places of the units: what its blocks can do, in their order. */
export function chainCanBeGood(walk: Walk): (candidate: Candidate) => number {
    return candidate => walk.score(candidate)
}
