import type { Unit } from "../../../../battle/Unit"
import type { ConsequenceStore } from "../../../../consequence/ConsequenceStore"
import type { Reaction } from "../../../../consequence/Reaction"

import type { Block, Blocks } from "../blocks"
import type { Candidate } from "../candidates"
import { blowOf } from "../predictedHits"
import type { Rule } from "../Rule"
import type { Scene, Threat } from "../Scene"
import type { Tally } from "../Tally"
import type { World } from "../World"

import { statusWorth } from "./statusWorth"

/** What one of our blocks lets us answer the blows with. */
interface Defense {
    /** What it answers to the blows, by the side they come from and their kind. */
    readonly reactions: readonly Reaction[]

    /** How many more blows it answers. */
    readonly charges: number

    /** How many of those each of our steps takes from it. */
    readonly lostPerStep: number
}

/** What is known of the blows to come, partway through a chain. */
export interface Guard {
    /** How many of the threats, in the order they play, were met already. */
    readonly settled: number

    readonly defenses: readonly Defense[]

    /** How many blows each unit kept from acting still lets go by, by its place among the units. */
    readonly silenced: ReadonlyMap<number, number>

    /** The hearts our blocks took from each unit: one that lost them all deals no blow. */
    readonly dealt: ReadonlyMap<number, number>

    /** The hearts the blows took from us. */
    readonly taken: number
}

/** The same, being written. */
interface Writing {
    settled: number
    defenses: Defense[]
    silenced: Map<number, number>
    dealt: Map<number, number>
    taken: number
}

/** When a threat plays among the actions: those of a pass before ours, then those after it. */
function turnOf({ pass, after }: Threat): number {
    return pass * 2 + (after ? 1 : 0)
}

function writing({ settled, defenses, silenced, dealt, taken }: Guard): Writing {
    return { settled, defenses: [...defenses], silenced: new Map(silenced), dealt: new Map(dealt), taken }
}

/**
 * The blows the others are guessed to deal us, met one after the other as the chain plays: those that miss
 * because we moved who deals them, those of a unit we keep from acting, those a defense of ours answers, and
 * those we take.
 */
export class Danger implements Rule<Guard> {

    /**
     * @param blocksOf - Those of another unit, to read what it is guessed to play.
     * @param sheets - What tells what a status does.
     */
    constructor(
        private readonly scene: Scene,
        private readonly blocksOf: (unit: Unit) => Blocks,
        private readonly sheets: ConsequenceStore,
    ){}


    public start(): Guard {
        return { settled: 0, defenses: [], silenced: new Map(), dealt: new Map(), taken: 0 }
    }

    public read(memory: Guard, block: Block, world: World|null, after: World|null, tally: Tally): Guard {
        if(!world || !after) return memory
        const guard = writing(memory)
        if(!block.action){
            this.#gain(guard, block)
            this.#harm(guard, block, world)
            return guard
        }
        const ours = world.pass * 2 + 1
        // WHAT PLAYS BEFORE US IN THIS PASS FINDS US AS WE WERE //
        this.#meet(guard, world, tally, ours - 1)
        // OUR STEP STARTS, THEN OUR ACTION PLAYS //
        guard.defenses = guard.defenses.map(defense => {
            return { ...defense, charges: defense.charges - defense.lostPerStep }
        })
        this.#gain(guard, block)
        this.#harm(guard, block, world)
        // WHAT PLAYS AFTER US FINDS US AS OUR ACTION LEFT US //
        this.#meet(guard, after, tally, ours)
        return guard
    }

    public end(memory: Guard, world: World|null, _: Candidate, tally: Tally): void {
        if(world) this.#meet(writing(memory), world, tally, Infinity)
    }


    #ordered: readonly Threat[]|null = null

    get #threats(): readonly Threat[] {
        this.#ordered ??= [...this.scene.threats(this.blocksOf)].sort((first, second) => {
            return turnOf(first) - turnOf(second)
        })
        return this.#ordered
    }

    /** Take what a block gives us to answer the blows with. */
    #gain(guard: Writing, { sheet }: Block): void {
        const reactions = sheet.reactions.filter(reaction => {
            if(!reaction.stimulus.startsWith("blow:")) return false
            return reaction.cancels || reaction.reduces || reaction.amplifies || reaction.retaliates
        })
        if(reactions.length === 0) return
        const lostPerStep = Math.max(0, ...sheet.self.statuses.map(({ type }) => {
            return this.sheets.status(type).lostPerStep
        }))
        const charges = Math.max(...reactions.map(reaction => reaction.charges))
        guard.defenses.push({ reactions, charges, lostPerStep })
    }

    /** Take note of what a block does to the foes that keeps them from dealing their blows. */
    #harm(guard: Writing, block: Block, world: World): void {
        for(const { unit, side, effect } of world.reached(block)){
            if(side !== "foe") continue
            const index = this.scene.view.units.indexOf(unit)
            if(effect.damage > 0) guard.dealt.set(index, (guard.dealt.get(index) ?? 0) + effect.damage)
            for(const { type } of effect.statuses){
                const { delay } = this.sheets.status(type)
                if(delay > (guard.silenced.get(index) ?? 0)) guard.silenced.set(index, delay)
            }
        }
    }

    /** Meet the threats playing up to a turn, as we stand in a world. */
    #meet(guard: Writing, world: World, tally: Tally, until: number): void {
        const threats = this.#threats
        while(guard.settled < threats.length && turnOf(threats[guard.settled]) <= until){
            this.#answer(guard, threats[guard.settled++], world, tally)
        }
    }

    #answer(guard: Writing, threat: Threat, world: World, tally: Tally): void {
        const { scene } = this
        const { index } = threat
        const attacker = scene.view.units[index]
        const foe = attacker.team !== scene.unit.team
        const left = scene.unit.life - guard.taken
        const blow = blowOf(scene, threat, world)
        const amount = Math.min(blow.amount, left)
        // A UNIT KEPT FROM ACTING //
        const waiting = guard.silenced.get(index) ?? 0
        if(waiting > 0 || (guard.dealt.get(index) ?? 0) >= attacker.life){
            if(waiting > 0) guard.silenced.set(index, waiting - 1)
            tally.add("silencedDamage", amount)
            return
        }
        // A BLOW THAT MISSES BECAUSE WE MOVED WHO DEALS IT //
        if(amount <= 0){
            const unmoved = Math.min(blowOf(scene, threat, world, false).amount, left)
            tally.add("pushedOutDamage", unmoved)
            return
        }
        // A BLOW OUR DEFENSES MAY ANSWER //
        const toward = world.positionOf(index, Math.max(0, threat.pass)).minus(world.pose.position)
        const from = toward.dot(world.pose.direction) < 0 ? "back" : "front"
        const name = `blow:${from}:${blow.nature?.name}`
        let received = amount
        for(let at = 0; at < guard.defenses.length; at++){
            const defense = guard.defenses[at]
            const reaction = defense.charges > 0 && defense.reactions.find(each => each.stimulus === name)
            if(!reaction) continue
            const spared = reaction.cancels ? amount : Math.min(amount, Math.max(0, reaction.prevented))
            received = amount - spared + Math.max(0, -reaction.prevented)
            tally.add("guardedDamage", spared)
            if(foe){
                tally.add("retaliationDamage", Math.max(0, reaction.onOther.damage))
                tally.add("retaliationStatus", statusWorth(reaction.onOther.statuses, "foe"))
            }
            guard.defenses[at] = { ...defense, charges: defense.charges - 1 }
            break
        }
        received = Math.min(received, left)
        guard.taken += received
        tally.add("incomingDamage", received)
        if(received > 0 && received >= left) tally.add("lethalTaken", 1)
    }
}
