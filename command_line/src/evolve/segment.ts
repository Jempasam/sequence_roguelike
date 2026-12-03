import { deckPlan, playNextRound } from "@game/core-src/games/mecard/sim/ai/lookaheadHelpers"
import { askAi } from "@game/core-src/games/mecard/sim/ai/UnitController"
import type { BattlePlan, UnitController } from "@game/core-src/games/mecard/sim/ai/UnitController"
import type { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import { rulesOf, STANDARD_NOTATION } from "@game/core-src/games/mecard/sim/evaluation/notation"
import { RoundJudge } from "@game/core-src/games/mecard/sim/evaluation/RoundJudge"
import type { ScoreWeights } from "@game/core-src/games/mecard/sim/evaluation/score"
import { loadBattle } from "@game/core-src/games/mecard/sim/save/battleSave"
import type { BattleSave } from "@game/core-src/games/mecard/sim/save/battleSave"

/**
 * Play some rounds from a battle written down, its first unit led by an AI, and note how much better it
 * stands for that unit then, by the notation the AIs share. The others play as they did in `sim`: their bot,
 * those against it using every usable they have ready.
 *
 * @param weights - How the judge weighs the life of the sides and the end of the battle.
 */
export function playSegment(
    situation: BattleSave, ai: UnitController, rounds: number, weights: ScoreWeights,
): number {
    const battle = loadBattle(situation)
    const [hero] = battle.units
    battle.control(hero, ai)
    const judge = new RoundJudge(battle, hero, rulesOf(STANDARD_NOTATION), weights)
    const before = judge.score()
    const planOf = (copy: Battle, unit: Unit): BattlePlan => {
        let plan: BattlePlan
        try {
            plan = askAi(copy, unit, copy.controllerOf(unit))
        }
        catch{
            plan = deckPlan(unit)
        }
        if(unit === hero) judge.chargeUsables(plan.usables?.length ?? 0)
        if(plan.usables || unit.team === hero.team) return plan
        return { ...plan, usables: unit.usables.filter(carried => !carried.spent) }
    }
    for(let round = 0; round < rounds && battle.phase !== "over"; round++) playNextRound(battle, planOf)
    return judge.score() - before
}
