import type { Blocks } from "./blocks"
import type { Candidate } from "./candidates"
import type { Weights } from "./FunnelParameters"
import { Benefit } from "./rules/Benefit"
import { Cost } from "./rules/Cost"
import { EndPlace } from "./rules/EndPlace"
import { Hit } from "./rules/Hit"
import type { Scene } from "./Scene"
import { Walk } from "./walk"
import { World } from "./World"

/** Reads candidates with the heuristics that play them on an imagined battle. */
export function seemsGoodWalk(scene: Scene, weights: Weights, blocks: Blocks): Walk {
    const rules = [new Hit(), new Benefit(), new EndPlace(), new Cost(scene.unit)]
    return new Walk(rules, weights, blocks, () => World.start(scene))
}

/** Does a chain seem good: whom its blocks reach from where they leave the unit, and what they do to them. */
export function chainSeemsGood(walk: Walk): (candidate: Candidate) => number {
    return candidate => walk.score(candidate)
}
