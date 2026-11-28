import { describe, expect, test } from "vitest"
import { DamageType } from "@game/core-src/games/mecard/sim/battle/DamageType"
import { FLAMETHROWER } from "@game/core-src/games/mecard/sim/card/subs/combat/Flamethrower"
import { FLAME_RECALL } from "@game/core-src/games/mecard/sim/card/subs/status/FlameRecall"
import { HEAVYWEIGHT, KNEECAP } from "@game/core-src/games/mecard/sim/card/subs/status/PushCards"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"
import { IRON_SHIELDED } from "@game/core-src/games/mecard/sim/status/subs/IronShield"
import { CRACKED } from "@game/core-src/games/mecard/sim/status/subs/Crack"
import { HEAVY } from "@game/core-src/games/mecard/sim/status/subs/Heaviness"

import { battle, chain, MONSTERS, play, unit } from "../../../fixtures"

// --- Tests ---

describe("Brise-genou", () => {
    test("an enemy just ahead → cracked and shoved away", () => {
        const on = battle()
        const hero = unit(on, 3, 4)
        const enemy = unit(on, 3, 3.4, { team: MONSTERS, hearts: Heart.many(RED_HEART, 30) })
        let cracked = false
        on.signals.statusAdded.add(({ unit: hit, type }) => {
            if(hit === enemy && type === CRACKED) cracked = true
        })
        play(on, [[hero, chain(KNEECAP)]])
        expect(cracked).toBe(true)
        expect(enemy.position.y).toBeLessThan(3.4)
    })
})

describe("Bouclier de Fer", () => {
    test("a unit wounding the shielded one → shoved violently away from it", () => {
        const on = battle()
        const hero = unit(on, 3, 3.9)
        const enemy = unit(on, 3, 3, { team: MONSTERS, hearts: Heart.many(RED_HEART, 30) })
        unit(on, 0.5, 0.5, { team: MONSTERS, hearts: Heart.many(RED_HEART, 30) })
        on.startRound()
        on.applyStatus(hero, IRON_SHIELDED, 2)
        hero.hearts.damage(1, DamageType.PHYSICAL, enemy)
        expect(enemy.position.y).toBeLessThan(2.5)
    })

    test("a wound with no author → nobody is shoved", () => {
        const on = battle()
        const hero = unit(on, 3, 3.9)
        const enemy = unit(on, 3, 3, { team: MONSTERS, hearts: Heart.many(RED_HEART, 30) })
        on.startRound()
        on.applyStatus(hero, IRON_SHIELDED, 2)
        hero.hearts.damage(1, DamageType.PHYSICAL, null)
        expect(enemy.position.y).toBeCloseTo(3, 1)
    })
})

describe("Poids lourd", () => {
    test("played → the hero holds heaviness", () => {
        const on = battle()
        const hero = unit(on, 3, 6)
        unit(on, 1, 1, { team: MONSTERS })
        let heavy = false
        on.signals.statusAdded.add(({ unit: gained, type }) => {
            if(gained === hero && type === HEAVY) heavy = true
        })
        play(on, [[hero, chain(HEAVYWEIGHT)]])
        expect(heavy).toBe(true)
    })
})

describe("Rappel de flamme", () => {
    test("a card of burn in the discard → brought back to the hand", () => {
        const on = battle()
        const hero = unit(on, 3, 3)
        unit(on, 1, 1, { team: MONSTERS })
        on.startRound()
        hero.hand.length = 0
        hero.decks.discard(FLAMETHROWER)
        FLAME_RECALL.get().use({ battle: on, unit: hero })
        expect(hero.hand).toContain(FLAMETHROWER)
    })
})
