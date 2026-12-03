import type { Vector2 } from "../../../base/Vector2"
import type { Pose } from "../../../battle/Action"
import type { Battle } from "../../../battle/Battle"
import type { Unit } from "../../../battle/Unit"
import { CardChain } from "../../../card/CardChain"
import { loadBattle, saveBattle } from "../../../save/battleSave"
import type { BattleSave } from "../../../save/battleSave"

import { DeckAi } from "../../Bot"
import { commitOthers, guessOthers } from "../../lookaheadHelpers"
import type { OtherPlans } from "../../lookaheadHelpers"
import { PredictionMemo } from "../../PredictingController"
import type { UnitController } from "../../UnitController"

import type { Block, Blocks } from "./blocks"
import type { Positions } from "./FunnelParameters"

/** A block another unit is guessed to play this round. */
export interface Threat {
    /** The unit that plays it, by its place among the units of the battle. */
    readonly index: number

    readonly block: Block

    /** The pass it is played in, 0 the first, -1 for a usable, which acts before it. */
    readonly pass: number

    /** Does its unit play after ours within a pass? */
    readonly after: boolean
}

/**
 * What a decision knows of the round: the battle saved to be played again, what the others are guessed to do,
 * and where they are thought to stand. Each is found the first time it is asked.
 */
export class Scene {

    /**
     * @param view - The battle as the unit knows it.
     * @param depth - The level the others are guessed at, see {@link PredictionMemo}.
     * @param players - What guesses the units of the players.
     */
    constructor(
        public readonly view: Battle,
        public readonly unit: Unit,
        private readonly positions: Positions,
        private readonly depth: number,
        private readonly players: UnitController,
    ){}


    /** The place of the unit among the units of the battle. */
    public get unitIndex(): number {
        return this.view.units.indexOf(this.unit)
    }

    /** @throws {@link Error} While a process goes on, when a battle cannot be saved. */
    public get save(): BattleSave {
        this.#save ??= saveBattle(this.view)
        return this.#save
    }

    public get plans(): OtherPlans {
        if(!this.#plans){
            const memo = new PredictionMemo(this.players, new DeckAi())
            this.#plans = guessOthers(this.view, this.unit, this.depth, memo)
        }
        return this.#plans
    }

    /** Where a unit, by its index, is thought to stand as a pass of the round starts, 0 the first. */
    public positionAt(index: number, pass: number): Vector2 {
        return this.poseAt(index, pass).position
    }

    /** The place and facing a unit, by its index, is thought to have as a pass of the round starts. */
    public poseAt(index: number, pass: number): Pose {
        if(this.positions === "start") return this.view.units[index]
        this.#passes ??= this.#watch()
        return this.#passes[Math.min(pass, this.#passes.length - 1)][index]
    }

    /**
     * What the other living units are guessed to play: the chain and the usables guessed for each, or those
     * it committed already.
     *
     * @param blocksOf - What reads the cards of a unit into blocks: asked the first time only.
     */
    public threats(blocksOf: (unit: Unit) => Blocks): readonly Threat[] {
        this.#threats ??= this.#guessed(blocksOf)
        return this.#threats
    }


    #save: BattleSave|null = null
    #plans: OtherPlans|null = null
    #passes: Pose[][]|null = null
    #threats: Threat[]|null = null

    #guessed(blocksOf: (unit: Unit) => Blocks): Threat[] {
        const { view, unit } = this
        const ours = view.initiative.indexOf(unit)
        return view.units.flatMap((other, index) => {
            if(other === unit || !other.alive) return []
            const plan = this.plans.get(index)
            const cards = plan?.chain.cards ?? view.planOf(other)?.cards ?? []
            const used = plan ? plan.usables ?? [] : view.activatedBy(other)
            if(cards.length === 0 && used.length === 0) return []
            const blocks = blocksOf(other)
            const after = view.initiative.indexOf(other) > ours
            const usables = used.flatMap(carried => {
                const at = other.usables.indexOf(carried)
                return at < 0 ? [] : [{ index, block: blocks.usable(at), pass: -1, after }]
            })
            const actions = blocks.of(cards).filter(block => block.action)
            return [...usables, ...actions.map((block, pass) => ({ index, block, pass, after }))]
        })
    }

    /** Play a round with our unit doing nothing: how each stood as each pass started, then once over. */
    #watch(): Pose[][] {
        const standing = (units: readonly Unit[]): Pose[] => {
            return units.map(({ position, direction }) => ({ position, direction }))
        }
        try {
            const copy = loadBattle(this.save)
            // THE UNITS OF THE START, WHICH THE ROUND MAY ADD TO OR TAKE AWAY //
            const units = [...copy.units]
            const passes: Pose[][] = []
            copy.passStarted.add(() => passes.push(standing(units)))
            copy.commit(units[this.unitIndex], new CardChain())
            commitOthers(copy, this.view, this.plans)
            copy.endPreparation()
            copy.playRound()
            passes.push(standing(units))
            return passes
        }
        catch{
            // A round that cannot be played: everyone is thought to stay.
            return [standing(this.view.units)]
        }
    }
}
