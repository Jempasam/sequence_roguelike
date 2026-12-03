import { describe, expect, it } from "vitest"

import { DeckAi } from "@game/core-src/games/mecard/sim/ai/Bot"
import { RandomAi } from "@game/core-src/games/mecard/sim/ai/RandomAi"
import { CortexAi } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexAi"
import type { CortexScoring } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexAi"
import { CORTEX_DEFAULTS } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexParameters"
import { CortexNetwork } from "@game/core-src/games/mecard/sim/ai/subs/cortex/Network"
import { DEDUCED, HELD, inSight, knownOf, SEEN } from "@game/core-src/games/mecard/sim/ai/subs/cortex/sight"
import { randomWeights } from "@game/core-src/games/mecard/sim/ai/subs/cortex/weights"
import { askAi } from "@game/core-src/games/mecard/sim/ai/UnitController"
import type { UnitController } from "@game/core-src/games/mecard/sim/ai/UnitController"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { Team } from "@game/core-src/games/mecard/sim/battle/Team"
import { CardChain } from "@game/core-src/games/mecard/sim/card/CardChain"
import { SECRET_CARD } from "@game/core-src/games/mecard/sim/card/subs/SecretCard"
import { SWORDSMAN_KIT } from "@game/core-src/games/mecard/sim/catalog/kits"
import { heroOf, heroSpec } from "@game/core-src/games/mecard/sim/run/Hero"

interface Sight {
    readonly showChain: boolean
    readonly showHand: boolean
}

/** A swordsman facing another, played as `controller` says and showing what `sight` says. */
function faced(controller: UnitController, sight: Sight) {
    const battle = new Battle(new Arena(9, 9), 4)
    const self = battle.add({
        ...heroSpec(heroOf(SWORDSMAN_KIT), new Team("Héros"), new Vector2(4.5, 7.5), Vector2.UP),
        controller: "bot",
    })
    const hero = heroSpec(heroOf(SWORDSMAN_KIT), new Team("Monstres"), new Vector2(4.5, 3.5), Vector2.DOWN)
    const other = battle.add({ ...hero, bases: { ...hero.bases, ...sight }, controller })
    battle.refill(self)
    battle.refill(other)
    battle.startRound()
    return { battle, self, other }
}

const unplanned = new RandomAi(new Rng(3))
const hidden: Sight = { showChain: false, showHand: false }

describe("knownOf", () => {
    it("a deck AI hiding everything → the chain of its deck, deduced", () => {
        const { battle, self, other } = faced(new DeckAi(), hidden)
        const { knowledge, cards } = knownOf(self, other, battle)
        expect(knowledge).toBe(DEDUCED)
        expect(cards.length).toBeGreaterThan(0)
    })

    it("a chain committed and shown → that chain, seen", () => {
        const { battle, self, other } = faced(unplanned, { showChain: true, showHand: false })
        const [first] = other.hand
        battle.commit(other, new CardChain([first]))
        expect(knownOf(self, other, battle)).toEqual({ knowledge: SEEN, cards: [first] })
    })

    it("no chain chosen and the hand shown → the hand", () => {
        const { battle, self, other } = faced(unplanned, { showChain: false, showHand: true })
        const { knowledge, cards } = knownOf(self, other, battle)
        expect(knowledge).toBe(HELD)
        expect(cards).toEqual(other.hand)
    })

    it("a chain and a hand both hidden → nothing", () => {
        const { battle, self, other } = faced(unplanned, hidden)
        expect(knownOf(self, other, battle).cards).toEqual([])
    })
})

describe("inSight", () => {
    it("nothing hidden → the view given", () => {
        const { battle, self } = faced(unplanned, { showChain: true, showHand: true })
        expect(inSight(self, battle, () => 1).view).toBe(battle)
    })

    it("a hand hidden → secret cards in a copy, the view left as it is", () => {
        const { battle, self, other } = faced(unplanned, hidden)
        const sighted = inSight(self, battle, () => 1)
        const [, copy] = sighted.view.units
        expect(copy.hand.every(card => card === SECRET_CARD)).toBe(true)
        expect(other.hand.some(card => card !== SECRET_CARD)).toBe(true)
    })

    it("a hidden chain committed → taken back, none chosen in the copy", () => {
        const { battle, self, other } = faced(unplanned, { showChain: false, showHand: true })
        const held = other.hand.length
        battle.commit(other, new CardChain([other.hand[0]]))
        const sighted = inSight(self, battle, () => 1)
        const [, copy] = sighted.view.units
        expect(sighted.view.planOf(copy)).toBeUndefined()
        expect(copy.hand).toHaveLength(held)
    })

    it("a cortex facing a unit hiding everything → a chain the battle takes, no card of the other told", () => {
        const { battle, self } = faced(unplanned, hidden)
        const ai = new CortexAi(
            new Rng(2), new CortexNetwork(randomWeights(new Rng(1))), true,
            { ...CORTEX_DEFAULTS, candidates: 40, finalists: 3 },
        )
        const scored: CortexScoring[] = []
        ai.scored.add(each => scored.push(each))
        const plan = askAi(battle, self, ai)
        expect(scored[0].situation.shown).toEqual([])
        expect(() => battle.commitPlan(self, plan)).not.toThrow()
    })
})
