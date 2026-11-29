import type { Vector2 } from "../../../base/Vector2"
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

import type { Positions } from "./FunnelParameters"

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
        if(this.positions === "start") return this.view.units[index].position
        this.#passes ??= this.#watch()
        return this.#passes[Math.min(pass, this.#passes.length - 1)][index]
    }


    #save: BattleSave|null = null
    #plans: OtherPlans|null = null
    #passes: Vector2[][]|null = null

    /** Play a round with our unit doing nothing: where each stood as each pass started, then once over. */
    #watch(): Vector2[][] {
        const standing = (units: readonly Unit[]): Vector2[] => units.map(each => each.position)
        try {
            const copy = loadBattle(this.save)
            // THE UNITS OF THE START, WHICH THE ROUND MAY ADD TO OR TAKE AWAY //
            const units = [...copy.units]
            const passes: Vector2[][] = []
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
