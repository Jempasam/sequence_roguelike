import type { Unit } from "../../../battle/Unit"
import type { PlaceEffect } from "../../../consequence/CardSheet"

import type { Block, Blocks } from "../funnel/blocks"
import type { Candidate } from "../funnel/candidates"
import { blowOf } from "../funnel/predictedHits"
import type { Scene } from "../funnel/Scene"
import { World } from "../funnel/World"

/** How many numbers tell what a chain is foreseen to do. */
export const OUTLOOK_FEATURES = 20

/** The distance a place is divided by, in meters: about an arena. */
const FAR = 9

/** What a chain is foreseen to do, added block after block. */
class Foreseen {

    /** The life each foe is foreseen to lose, by its place among the units. */
    public readonly dealt = new Map<number, number>()

    public allyDamage = 0
    public slam = 0
    public foeStatuses = 0
    public mending = 0
    public selfDamage = 0
    public selfStatuses = 0
    public summoned = 0

    /** The actions that reach nobody and do nothing to the unit. */
    public idle = 0
    public actions = 0

    public add(world: World, block: Block): void {
        const reached = world.reached(block)
        for(const { unit, side, effect } of reached){
            if(side === "foe") this.#strike(world.scene.view.units.indexOf(unit), effect)
            else {
                this.allyDamage += effect.damage
                this.mending += effect.heal + effect.shield
            }
        }
        const { self } = block.sheet
        this.mending += self.heal + self.shield
        this.selfDamage += self.damage
        this.selfStatuses += self.statuses.length
        this.summoned += self.summoned
        if(!block.action) return
        this.actions++
        const touches = self.heal + self.shield + self.statuses.length + self.summoned
        if(reached.length === 0 && touches === 0) this.idle++
    }


    #strike(index: number, effect: PlaceEffect): void {
        this.dealt.set(index, (this.dealt.get(index) ?? 0) + effect.damage)
        this.slam += effect.slam
        this.foeStatuses += effect.statuses.length
    }
}

/**
 * What a candidate is foreseen to do, as numbers, read from the sheets of its blocks and from what the others
 * are guessed to play, without playing it.
 *
 * @param blocks - Those of the unit deciding.
 * @param blocksOf - Those of another unit.
 */
export function outlookOf(
    scene: Scene, blocks: Blocks, blocksOf: (unit: Unit) => Blocks, { cards, usables }: Candidate,
): Float32Array {
    const { unit, view } = scene
    const seen = new Foreseen()
    let world = World.start(scene)
    const played = [...usables.map(at => blocks.usable(at)), ...blocks.of(cards)]
    /** The world as the unit starts, then after each of its actions. */
    let states = [world]
    for(const block of played){
        seen.add(world, block)
        world = world.after(block)
        states = block.action ? [...states, world] : [world]
    }

    // WHAT THE FOES WOULD LOSE //
    let damage = 0
    let kills = 0
    for(const [index, amount] of seen.dealt){
        const { life } = view.units[index]
        damage += Math.min(amount, life)
        if(life > 0 && amount >= life) kills++
    }
    const foes = view.units.filter(each => each.alive && each.team !== unit.team && each.decisive)

    // WHAT THE UNIT WOULD TAKE, WHERE THE CHAIN LEAVES IT AS EACH BLOW COMES //
    let taken = 0
    for(const threat of scene.threats(blocksOf)){
        const { pass, after } = threat
        const at = Math.max(0, Math.min(after ? pass + 1 : pass, states.length - 1))
        taken += blowOf(scene, threat, states[at]).amount
    }

    // WHERE THE UNIT WOULD END //
    const start = World.start(scene)
    const before = start.nearest("foe")
    const nearest = world.nearest("foe")
    const away = (from: World, index: number|null): number => {
        return index === null ? 0 : from.positionOf(index).distance(from.pose.position)
    }
    const toward = nearest === null ? null : world.positionOf(nearest).minus(world.pose.position).normalized

    return Float32Array.of(
        damage / 4, kills / 2, kills > 0 && kills >= foes.length ? 1 : 0, seen.dealt.size / 3,
        seen.allyDamage / 4, seen.slam / 4, seen.foeStatuses / 3, seen.mending / 4,
        seen.selfDamage / 4, seen.selfStatuses / 3, seen.summoned / 2,
        taken / 4, taken + seen.selfDamage >= unit.life ? 1 : 0,
        (away(start, before) - away(world, nearest)) / 4, away(world, nearest) / FAR,
        toward ? world.pose.direction.dot(toward) : 0,
        seen.idle / 4, seen.actions / 6, cards.length / 8, usables.length / 2,
    )
}
