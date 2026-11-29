import { describe, expect, test } from "vitest"
import { DeckAi } from "@game/core-src/games/mecard/sim/ai/Bot"
import { chainIsGood } from "@game/core-src/games/mecard/sim/ai/subs/funnel/chainIsGood"
import { FUNNEL_COUNTS, FunnelAi } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelAi"
import { FUNNEL_DEFAULTS, FUNNEL_PRESETS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import { Scene } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Scene"
import { askAi, viewFor } from "@game/core-src/games/mecard/sim/ai/UnitController"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { TURNS } from "@game/core-src/games/mecard/sim/card/subs/movement/TurnCard"

import { battle, HEROES, MONSTERS, unit } from "../../../fixtures"

/** A hero with a slash, a step and turns unlimited, a foe `distance` meters above it. */
function preparing(distance = 2) {
    const on = battle()
    const hero = unit(on, 3, 5, { team: HEROES, hand: [SLASH] })
    hero.grantUnlimited([STEP, ...TURNS])
    const foe = unit(on, 3, 5 - distance, { team: MONSTERS, hand: [] })
    on.control(foe, new DeckAi())
    on.startRound()
    return { on, hero, foe }
}

describe("FunnelAi", () => {
    test("→ a chain the unit may commit, the battle left as it was", () => {
        const { on, hero } = preparing()
        const before = JSON.stringify(on.save())
        const { chain } = askAi(on, hero, new FunnelAi(new Rng(2)))
        expect(JSON.stringify(on.save())).toBe(before)
        expect(chain.size).toBeLessThanOrEqual(hero.stats.chainSize.value)
        on.commit(hero, chain)
    })

    test("a foe out of reach → a step before the blow", () => {
        const { on, hero, foe } = preparing()
        const life = foe.life
        on.commit(hero, askAi(on, hero, new FunnelAi(new Rng(2))).chain)
        on.endPreparation()
        on.playRound()
        expect(foe.life).toBeLessThan(life)
    })

    test("pure heuristics → no round played to choose", () => {
        const { on, hero } = preparing()
        const parameters = { ...FUNNEL_DEFAULTS, ...FUNNEL_PRESETS.funnel_heuristic }
        FUNNEL_COUNTS.isGood = 0
        askAi(on, hero, new FunnelAi(new Rng(2), true, parameters))
        expect(FUNNEL_COUNTS.isGood).toBe(0)
    })

    test("a chain played on from its first round → scored as when both are played at once", () => {
        const { on, hero } = preparing()
        const { view, unit: seen } = viewFor(on, hero, { seed: 4 })
        const scene = new Scene(view, seen, "start", 0, new DeckAi())
        const candidate = { cards: [STEP, SLASH], usables: [] }
        const held = chainIsGood(scene, 2)
        held.oneRound(candidate)
        expect(held.twoRounds(candidate)).toEqual(chainIsGood(scene, 0).twoRounds(candidate))
    })

    test("the same view and the same seed → the same chain", () => {
        const { on, hero } = preparing()
        const { view, unit: seen } = viewFor(on, hero, { seed: 4 })
        const first = new FunnelAi(new Rng(7)).decide(seen, view, -1)
        const second = new FunnelAi(new Rng(7)).decide(seen, view, -1)
        expect(second.chain.cards).toEqual(first.chain.cards)
    })
})
