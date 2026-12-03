import type { Unit } from "../../../battle/Unit"

import { activeRules } from "./activeRules"
import type { Ruled } from "./activeRules"
import type { Blocks } from "./blocks"
import type { Candidate } from "./candidates"
import type { Weights } from "./FunnelParameters"
import { Benefit } from "./rules/Benefit"
import { Cost } from "./rules/Cost"
import { Danger } from "./rules/Danger"
import { EndAllyGap } from "./rules/EndAllyGap"
import { EndBehind } from "./rules/EndBehind"
import { EndCornered } from "./rules/EndCornered"
import { EndCrowd } from "./rules/EndCrowd"
import { EndFlank } from "./rules/EndFlank"
import { EndFoeReach } from "./rules/EndFoeReach"
import { EndPlace } from "./rules/EndPlace"
import { EndReadiness } from "./rules/EndReadiness"
import { EndSight } from "./rules/EndSight"
import { EndThreatGap } from "./rules/EndThreatGap"
import { FocusFire } from "./rules/FocusFire"
import { FoeCornered } from "./rules/FoeCornered"
import { FoesHit } from "./rules/FoesHit"
import { Hit } from "./rules/Hit"
import { IdleTurn } from "./rules/IdleTurn"
import { LostStride } from "./rules/LostStride"
import { Propulsion } from "./rules/Propulsion"
import { StaleStatus } from "./rules/StaleStatus"
import type { Scene } from "./Scene"
import { Walk } from "./walk"
import { World } from "./World"

/**
 * Reads candidates with the heuristics that play them on an imagined battle. Those whose signals all weigh
 * nothing are left out.
 *
 * @param blocksOf - Those of another unit, to read what it is guessed to play.
 * @param reach - How far the best blow of the unit reaches, none when it is not told.
 */
export function seemsGoodWalk(
    scene: Scene, weights: Weights, blocks: Blocks, blocksOf: (unit: Unit) => Blocks, reach = 0,
): Walk {
    const ruled: Ruled[] = [
        [new Hit(), [
            "foeDamage", "allyDamage", "minionDamage", "earlyDamage", "foeKill", "allyKill", "wastedBlow",
            "foeShare",
        ]],
        [new Benefit(blocks.sheets), [
            "allyHeal", "allyShield", "allyStatus", "foeStatus", "foeDamage", "summonPlaced", "tickDamage",
        ]],
        [new EndPlace(), ["endDistance", "endFacing"]],
        [new Cost(scene.unit, { cards: "cardSpent", usables: "usableUsed" }), ["cardSpent", "usableUsed"]],
        [new Propulsion(), ["wallSlam"]],
        [new Danger(scene, blocksOf, blocks.sheets), [
            "incomingDamage", "guardedDamage", "retaliationDamage", "retaliationStatus", "silencedDamage",
            "pushedOutDamage", "lethalTaken",
        ]],
        [new FoesHit(), ["foesHit"]],
        [new LostStride(), ["lostStride"]],
        [new IdleTurn(), ["idleTurn"]],
        [new EndCrowd(), ["endCrowd"]],
        [new EndFlank(), ["endFlank"]],
        [new EndAllyGap(), ["endAllyGap"]],
        [new EndCornered(), ["endCornered"]],
        [new EndReadiness(reach), ["endReadiness"]],
        [new EndThreatGap(scene, blocksOf), ["endThreatGap"]],
        [new EndSight(), ["endSight"]],
        [new FocusFire(scene, blocksOf), ["focusFire"]],
        [new StaleStatus(), ["staleStatus"]],
        [new EndBehind(), ["endBehind"]],
        [new EndFoeReach(scene, blocksOf), ["endFoeReach"]],
        [new FoeCornered(), ["foeCornered"]],
    ]
    return new Walk(activeRules(ruled, weights), weights, blocks, () => World.start(scene))
}

/** Does a chain seem good: whom its blocks reach from where they leave the unit, and what they do to them. */
export function chainSeemsGood(walk: Walk): (candidate: Candidate) => number {
    return candidate => walk.score(candidate)
}
