import { describe, expect, it } from "vitest"

import { CortexAi } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexAi"
import type { CortexScoring, CortexTrials } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexAi"
import { CORTEX_DEFAULTS } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexParameters"
import { encodeSituation } from "@game/core-src/games/mecard/sim/ai/subs/cortex/encoding"
import { CortexNetwork } from "@game/core-src/games/mecard/sim/ai/subs/cortex/Network"
import { randomWeights } from "@game/core-src/games/mecard/sim/ai/subs/cortex/weights"
import { askAi } from "@game/core-src/games/mecard/sim/ai/UnitController"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { Team } from "@game/core-src/games/mecard/sim/battle/Team"
import { SWORDSMAN_KIT } from "@game/core-src/games/mecard/sim/catalog/kits"
import { GOBLIN } from "@game/core-src/games/mecard/sim/catalog/monsters"
import { foeOf, heroOf, heroSpec } from "@game/core-src/games/mecard/sim/run/Hero"

const network = new CortexNetwork(randomWeights(new Rng(1)))

function started(seed = 4, from = 7.5): Battle {
    const battle = new Battle(new Arena(9, 9), seed)
    const hero = battle.add({
        ...heroSpec(heroOf(SWORDSMAN_KIT), new Team("Héros"), new Vector2(4.5, from), Vector2.UP),
        controller: "bot",
    })
    battle.refill(hero)
    const foe = foeOf(GOBLIN, "Gobelin", 1)
    battle.add({
        ...heroSpec(foe, new Team("Monstres"), new Vector2(4.5, 3.5), Vector2.DOWN), controller: "bot",
    })
    battle.startRound()
    return battle
}

function decided(finalists: number, battle = started()) {
    const ai = new CortexAi(new Rng(2), network, true, { ...CORTEX_DEFAULTS, candidates: 60, finalists })
    const scored: CortexScoring[] = []
    const evaluated: CortexTrials[] = []
    ai.scored.add(each => scored.push(each))
    ai.evaluated.add(each => evaluated.push(each))
    const [hero] = battle.units
    return { battle, hero, plan: askAi(battle, hero, ai), scored, evaluated }
}

describe("CortexAi", () => {
    it("a hero asked → a chain the battle takes", () => {
        const { battle, hero, plan } = decided(4)
        expect(() => battle.commitPlan(hero, plan)).not.toThrow()
    })

    it("several finalists → how each played chain went is told", () => {
        const { evaluated } = decided(4)
        expect(evaluated).toHaveLength(1)
        expect(evaluated[0].values.length).toBe(evaluated[0].situation.chains.length)
        expect(evaluated[0].values.length).toBeGreaterThan(1)
    })

    it("a single finalist → no chain played", () => {
        const { scored, evaluated } = decided(1)
        expect(scored).toHaveLength(1)
        expect(evaluated).toHaveLength(0)
    })

    it("the same decision encoded twice → the same numbers", () => {
        const [first] = decided(1).scored
        const again = encodeSituation(first.unit, first.view, first.reserve, first.candidates, first.outlook)
        expect(again).toEqual(first.situation)
    })

    it("a sword in hand, a goblin right ahead → some chain foreseen to hurt it, some to hurt nobody", () => {
        const [first] = decided(1, started(6, 4.5)).scored
        const damage = first.situation.chains.map(chain => chain.outlook[0])
        expect(Math.max(...damage)).toBeGreaterThan(0)
        expect(Math.min(...damage)).toBe(0)
    })
})
