import type { Unit } from "../../../battle/Unit"

import type { Blocks } from "./blocks"
import type { Candidate } from "./candidates"
import type { Weights } from "./FunnelParameters"
import { CardValue } from "./rules/CardValue"
import { Cost } from "./rules/Cost"
import { Reach } from "./rules/Reach"
import { Walk } from "./walk"

/** Reads candidates with the heuristics that see no geometry. */
export function canBeGoodWalk(unit: Unit, weights: Weights, blocks: Blocks): Walk {
    return new Walk([new CardValue(), new Reach(), new Cost(unit)], weights, blocks)
}

/** May a chain be good, whatever the places of the units: what its blocks can do, in their order. */
export function chainCanBeGood(walk: Walk): (candidate: Candidate) => number {
    return candidate => walk.score(candidate)
}
