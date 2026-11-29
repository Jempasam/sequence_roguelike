import { describe, expect, test } from "vitest"
import { DeckAi } from "@game/core-src/games/mecard/sim/ai/Bot"
import { reserve, sequences, usableChoices } from "@game/core-src/games/mecard/sim/ai/subs/funnel/candidates"
import { cardIsValid } from "@game/core-src/games/mecard/sim/ai/subs/funnel/cardIsValid"
import { Scene } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Scene"
import { turnCandidates } from "@game/core-src/games/mecard/sim/ai/subs/funnel/turnVariants"
import { World } from "@game/core-src/games/mecard/sim/ai/subs/funnel/World"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { TURNS } from "@game/core-src/games/mecard/sim/card/subs/movement/TurnCard"
import { FIRE } from "@game/core-src/games/mecard/sim/card/subs/spell/ElementCard"
import { SPELL } from "@game/core-src/games/mecard/sim/card/subs/spell/SpellCard"

import { battle, HEROES, MONSTERS, unit } from "../../../fixtures"

/** The world of a lone hero facing up, a foe above it, no ally. */
function facingFoe(): World {
    const on = battle()
    const hero = unit(on, 3, 5, { team: HEROES, hand: [SLASH] })
    unit(on, 3, 1, { team: MONSTERS, hand: [SLASH] })
    on.startRound()
    return World.start(new Scene(on, hero, "start", 0, new DeckAi()))
}

describe("reserve", () => {
    test("a unit playing turns unlimited → one card for all of them", () => {
        const on = battle()
        const hero = unit(on, 3, 5, { hand: [SLASH] })
        hero.grantUnlimited([STEP, ...TURNS])
        expect(reserve(hero, on)).toEqual([SLASH, STEP, TURNS[0]])
    })
})

describe("sequences", () => {
    test("the same card twice → each row once", () => {
        const rows = sequences([SLASH, SLASH, STEP], 2, Infinity, new Rng(1))
        expect(rows).toEqual([[], [SLASH], [SLASH, SLASH], [SLASH, STEP], [STEP], [STEP, SLASH]])
    })

    test("more rows than the most asked → no more than it, within the size", () => {
        const rows = sequences([SLASH, STEP, SPELL, FIRE], 3, 10, new Rng(1))
        expect(rows.length).toBeLessThanOrEqual(10)
        for(const row of rows) expect(row.length).toBeLessThanOrEqual(3)
    })
})

describe("usableChoices", () => {
    test("usables left aside → only the empty choice", () => {
        const on = battle()
        expect(usableChoices(unit(on, 3, 5), false)).toEqual([[]])
    })
})

describe("cardIsValid", () => {
    test("a spell with no element → cannot play", () => {
        expect(cardIsValid(SPELL, [SPELL, SLASH])).toBe(false)
    })

    test("a spell with an element → both can play", () => {
        expect(cardIsValid(SPELL, [SPELL, FIRE])).toBe(true)
        expect(cardIsValid(FIRE, [SPELL, FIRE])).toBe(true)
    })
})

describe("turnCandidates", () => {
    test("all → every direction", () => {
        expect(turnCandidates(["all"], facingFoe())).toHaveLength(TURNS.length)
    })

    test("toward an ally with none → nothing", () => {
        expect(turnCandidates(["ally"], facingFoe())).toEqual([])
    })

    test("enemy and away → opposite turns", () => {
        expect(turnCandidates(["enemy", "away"], facingFoe())).toEqual([TURNS[0], TURNS[TURNS.length / 2]])
    })
})
