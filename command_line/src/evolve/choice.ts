import { askAi } from "@game/core-src/games/mecard/sim/ai/UnitController"
import type { UnitController } from "@game/core-src/games/mecard/sim/ai/UnitController"
import { loadBattle, savedCard } from "@game/core-src/games/mecard/sim/save/battleSave"
import type { BattleSave } from "@game/core-src/games/mecard/sim/save/battleSave"

/**
 * What an AI would play for the hero of a battle written down, as a text that tells two plans apart: its
 * cards in order, then its usables. None when it cannot decide there.
 */
export function choiceOf(situation: BattleSave, ai: UnitController): string|null {
    try {
        const battle = loadBattle(situation)
        const [hero] = battle.units
        battle.control(hero, ai)
        battle.startRound()
        const plan = askAi(battle, hero, ai)
        const cards = plan.chain.cards.map(card => JSON.stringify(savedCard(card)))
        const usables = (plan.usables ?? []).map(each => each.usable.name)
        return `${cards.join("|")}/${usables.join(",")}`
    }
    catch{
        return null
    }
}
