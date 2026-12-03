import { Scope } from "../../../../lifetime"
import type { Battle } from "../battle/Battle"
import type { Team } from "../battle/Team"
import type { Unit } from "../battle/Unit"

import type { Judging, JudgeRule } from "./JudgeRule"
import { score, STANDARD_SCORE } from "./score"
import type { ScoreWeights } from "./score"
import { USABLE_COST } from "./weights"

/** How a round went for a team. */
export interface TeamStanding {
    readonly team: Team

    /** What the battle gives it: see {@link score}. */
    readonly base: number

    /** What the rules of the judge add. */
    readonly added: number

    readonly total: number
}

/**
 * Follows a battle and notes how its round goes for each team: the life of each side, a win or a loss, and
 * what its rules add.
 *
 * @remarks
 * It is made before the usables are used and the round played, reads the battle and changes nothing of it.
 * The amounts are added one by one in the order they come, so the same round always gets the same note to the
 * last bit.
 */
export class RoundJudge {

    /**
     * @param viewpoint - The unit the round is judged from, see {@link Judging.viewpoint}.
     * @param weights - How the life of the sides and the end of the battle weigh.
     */
    constructor(
        battle: Battle,
        viewpoint: Unit,
        private readonly rules: readonly JudgeRule[],
        private readonly weights: ScoreWeights = STANDARD_SCORE,
    ){
        this.#judging = {
            battle, viewpoint,
            members: team => team === viewpoint.team
                ? [viewpoint]
                : battle.units.filter(unit => unit.team === team),
        }
        const add = (team: Team, amount: number): void => this.#add(team, amount)
        this.#observers = new Scope(...rules.flatMap(rule => rule.plug?.(this.#judging, add) ?? []))
    }


    /** Add an amount to a team as it is told. */
    public charge(amount: number, team: Team = this.#judging.viewpoint.team): void {
        this.#add(team, amount)
    }

    /** Count the usables the viewpoint uses this round, each costing {@link USABLE_COST}. */
    public chargeUsables(count: number): void {
        this.charge(-USABLE_COST * count)
    }

    /** The note of a team as the battle stands now. It changes nothing: the battle may be played further. */
    public score(team: Team = this.#judging.viewpoint.team): number {
        return score(this.#judging.battle, team, this.weights) + this.#added(team)
    }

    /** The note of each team of the battle, in the order their units come. */
    public standings(): TeamStanding[] {
        const { battle } = this.#judging
        return [...new Set(battle.units.map(unit => unit.team))].map(team => {
            const base = score(battle, team, this.weights)
            const added = this.#added(team)
            return { team, base, added, total: base + added }
        })
    }

    /** Listen to the battle no more: the notes may still be asked. */
    public dispose(): void {
        this.#observers.remove()
    }


    readonly #judging: Judging
    readonly #observers: Scope

    /** What each team gained as the round played. */
    readonly #gained = new Map<Team, number>()

    #add(team: Team, amount: number): void {
        this.#gained.set(team, (this.#gained.get(team) ?? 0) + amount)
    }

    /** What the rules add to a team: what it gained, then what it has now. */
    #added(team: Team): number {
        let added = this.#gained.get(team) ?? 0
        for(const rule of this.rules) rule.end?.(this.#judging, team, amount => { added += amount })
        return added
    }
}
