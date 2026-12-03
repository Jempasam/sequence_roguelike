import type { DamageType } from "../../../battle/DamageType"
import type { Unit } from "../../../battle/Unit"
import { effectAt, offsetOf } from "../../../consequence/CardSheet"

import type { Blocks } from "./blocks"
import type { Candidate } from "./candidates"
import type { Scene, Threat } from "./Scene"
import { World } from "./World"

/** A blow guessed to reach our unit. */
export interface Hit {
    /** Who deals it, by its place among the units of the battle. */
    readonly index: number

    /** The pass it comes in, 0 the first, -1 before it. */
    readonly pass: number

    /** The hearts it is guessed to take. */
    readonly amount: number
}

/** The hearts a guessed block would take from our unit, and their kind. */
export interface Blow {
    readonly amount: number
    readonly nature: DamageType|null
}

const MISS: Blow = { amount: 0, nature: null }

/**
 * What a threat takes from our unit as it stands in a world, from where its unit is thought to be.
 *
 * @param shifted - Is its unit where our blocks moved it, rather than where it would be without them?
 */
export function blowOf(scene: Scene, { index, block, pass }: Threat, world: World, shifted = true): Blow {
    const at = Math.max(0, pass)
    const from = shifted ? world.positionOf(index, at) : scene.positionAt(index, at)
    const place = offsetOf(world.pose.position.minus(from), scene.poseAt(index, at).direction)
    const side = scene.view.units[index].team === scene.unit.team ? "ally" : "foe"
    const effect = effectAt(block.sheet[side], place)
    return effect && effect.damage > 0 ? { amount: effect.damage, nature: effect.nature } : MISS
}

/** The battle imagined as our unit has played some actions of a candidate, from none to all of them. */
function statesOf(scene: Scene, blocks: Blocks, { cards, usables }: Candidate): World[] {
    let world = usables.reduce((before, at) => before.after(blocks.usable(at)), World.start(scene))
    const states = [world]
    for(const block of blocks.of(cards)){
        world = world.after(block)
        if(block.action) states.push(world)
    }
    return states
}

/**
 * The blows the others are guessed to deal our unit as it plays a candidate: each block they are guessed to
 * play, from where its unit is thought to stand, on our unit where the candidate leaves it as that block is
 * played.
 *
 * @param blocks - Those of our unit.
 * @param blocksOf - Those of another unit.
 */
export function predictedHits(
    scene: Scene, blocks: Blocks, blocksOf: (unit: Unit) => Blocks, candidate: Candidate,
): Hit[] {
    const states = statesOf(scene, blocks, candidate)
    return scene.threats(blocksOf).flatMap(threat => {
        const { index, pass, after } = threat
        // A unit playing after ours in a pass finds it as its action of that pass left it.
        const played = Math.max(0, Math.min(after ? pass + 1 : pass, states.length - 1))
        const { amount } = blowOf(scene, threat, states[played])
        return amount > 0 ? [{ index, pass, amount: Math.min(amount, scene.unit.life) }] : []
    })
}
