import type { Unit } from "../../../../battle/Unit"
import { effectAt, offsetOf } from "../../../../consequence/CardSheet"

import type { Block, Blocks } from "../blocks"
import type { Rule } from "../Rule"
import type { Scene } from "../Scene"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { standing } from "./standing"

/** The hearts the blocks before took from the foes aimed at, by their place among the units of the battle. */
type Dealt = ReadonlyMap<number, number>

/**
 * The life the chain takes from the foes an ally is guessed to hurt this round too, never more than such a
 * foe has left over the whole chain.
 */
export class FocusFire implements Rule<Dealt> {

    /** @param blocksOf - Those of another unit, to read what it is guessed to play. */
    constructor(private readonly scene: Scene, private readonly blocksOf: (unit: Unit) => Blocks){}


    public start(): Dealt {
        return new Map()
    }

    public read(before: Dealt, block: Block, world: World|null, _: unknown, tally: Tally): Dealt {
        if(!world) return before
        let dealt = before
        let focused = 0
        for(const { unit, side, effect } of world.reached(block)){
            if(side !== "foe" || effect.damage <= 0) continue
            const index = world.scene.view.units.indexOf(unit)
            if(!this.#aimedAt(world).has(index)) continue
            const done = dealt.get(index) ?? 0
            const taken = Math.min(effect.damage, unit.life - done)
            if(taken <= 0) continue
            dealt = new Map(dealt).set(index, done + taken)
            focused += taken
        }
        tally.add("focusFire", focused)
        return dealt
    }

    public end(): void {}


    #aimed: ReadonlySet<number>|null = null

    /** The foes the allies are guessed to hurt, from where all are thought to stand: found once. */
    #aimedAt(world: World): ReadonlySet<number> {
        if(this.#aimed) return this.#aimed
        const { view, unit } = this.scene
        const foes = standing(world, "foe")
        const aimed = new Set<number>()
        for(const { index, block, pass } of this.scene.threats(this.blocksOf)){
            if(view.units[index].team !== unit.team) continue
            const at = Math.max(0, pass)
            const { direction } = this.scene.poseAt(index, at)
            for(const foe of foes){
                const way = this.scene.positionAt(foe, at).minus(this.scene.positionAt(index, at))
                const effect = effectAt(block.sheet.foe, offsetOf(way, direction))
                if(effect && effect.damage > 0) aimed.add(foe)
            }
        }
        this.#aimed = aimed
        return aimed
    }
}
