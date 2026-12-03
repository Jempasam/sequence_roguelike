import { DeckAi } from "@game/core-src/games/mecard/sim/ai/Bot"
import { CortexAi } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexAi"
import { CORTEX_DEFAULTS } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexParameters"
import { encodeSituation } from "@game/core-src/games/mecard/sim/ai/subs/cortex/encoding"
import type { CortexNetwork } from "@game/core-src/games/mecard/sim/ai/subs/cortex/Network"
import { askAi } from "@game/core-src/games/mecard/sim/ai/UnitController"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { Team } from "@game/core-src/games/mecard/sim/battle/Team"
import { ARCHER_KIT, LANCER_KIT, SWORDSMAN_KIT } from "@game/core-src/games/mecard/sim/catalog/kits"
import { ARCHER, GOBLIN, SHIELD_GUARD } from "@game/core-src/games/mecard/sim/catalog/monsters"
import { ARENA_SIZE, monsterStart, partyStarts } from "@game/core-src/games/mecard/sim/run/formation"
import { foeOf, heroOf, heroSpec } from "@game/core-src/games/mecard/sim/run/Hero"

const HEROES = [SWORDSMAN_KIT, ARCHER_KIT, LANCER_KIT]
const MONSTERS = [GOBLIN, GOBLIN, ARCHER, SHIELD_GUARD]

const BATTLES = 8
const ROUNDS = 5

/** What the network cost for a decision, and how many chains it scored. */
interface Cost {
    readonly milliseconds: number
    readonly encoding: number
    readonly chains: number

    /** The cards of all its chains together. */
    readonly cards: number
}

function battleOf(seed: number): Battle {
    const battle = new Battle(new Arena(ARENA_SIZE, ARENA_SIZE), seed)
    const heroes = new Team("Héros")
    const monsters = new Team("Monstres")
    const starts = partyStarts(HEROES.length)
    HEROES.forEach((kit, index) => {
        const unit = battle.add({ ...heroSpec(heroOf(kit), heroes, starts[index], Vector2.UP), controller: "bot" })
        battle.refill(unit)
    })
    MONSTERS.forEach((monster, index) => {
        const foe = foeOf(monster, `${monster.name} ${index + 1}`, 1)
        battle.add({ ...heroSpec(foe, monsters, monsterStart(index), Vector2.DOWN), controller: "bot" })
    })
    return battle
}

function quantile(values: readonly number[], share: number): number {
    const sorted = [...values].sort((first, second) => first - second)
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0
}

/**
 * Measure what the network of a cortex costs for the decisions of heroes in battles going on: the encoding
 * of the situation and the scoring of its chains, neither the search of the chains nor any battle played.
 */
export function benchCortex(network: CortexNetwork, print: (line: string) => void): void {
    const costs: Cost[] = []
    for(let seed = 1; seed <= BATTLES; seed++){
        const battle = battleOf(seed)
        const ai = new CortexAi(new Rng(seed), network, true, { ...CORTEX_DEFAULTS, finalists: 1 })
        ai.scored.add(({ unit, view, reserve, candidates, outlook }) => {
            const start = performance.now()
            const situation = encodeSituation(unit, view, reserve, candidates, outlook)
            const encoded = performance.now()
            network.score(situation)
            costs.push({
                milliseconds: performance.now() - start, encoding: encoded - start, chains: candidates.length,
                cards: candidates.reduce((sum, each) => sum + each.cards.length, 0),
            })
        })
        for(let round = 0; round < ROUNDS && battle.phase !== "over"; round++){
            battle.startRound()
            const planners = [...battle.initiative]
            const plans = planners.map(unit => {
                return unit.team.name === "Héros" ? askAi(battle, unit, ai) : new DeckAi().decide(unit)
            })
            planners.forEach((unit, index) => battle.commitPlan(unit, plans[index]))
            battle.endPreparation()
            battle.playRound()
        }
    }
    const times = costs.map(cost => cost.milliseconds)
    const encodings = costs.map(cost => cost.encoding)
    const chains = costs.map(cost => cost.chains)
    const cards = costs.map(cost => cost.cards)
    print(`${costs.length} décisions`)
    for(const [name, share] of [["médiane", 0.5], ["95e centile", 0.95], ["99e centile", 0.99]] as const){
        const total = quantile(times, share).toFixed(2)
        const encoding = quantile(encodings, share).toFixed(2)
        const sizes = `${quantile(chains, share)} chaînes, ${quantile(cards, share)} cartes lues`
        print(`${name.padEnd(12)} réseau ${total} ms dont encodage ${encoding} ms, ${sizes}`)
    }
}
