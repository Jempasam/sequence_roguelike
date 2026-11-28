import { describe, expect, test } from "vitest"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { THRUST } from "@game/core-src/games/mecard/sim/card/subs/attack/Thrust"
import { ANGRY_BLOW } from "@game/core-src/games/mecard/sim/card/subs/modifier/Impacts"
import { DRUNKEN_CHARGE, PERSEVERANCE } from "@game/core-src/games/mecard/sim/card/subs/modifier/Inflicted"
import { RESONANCE } from "@game/core-src/games/mecard/sim/card/subs/modifier/Resonance"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"

import { battle, chain, MONSTERS, play, unit } from "../../../fixtures"

// --- Tests ---

describe("Persévérance", () => {
    test("a slash in the void → played twice", () => {
        const on = battle()
        const hero = unit(on, 3, 6)
        unit(on, 1, 1, { team: MONSTERS })
        let blows = 0
        hero.attacking.add(() => blows++)
        play(on, [[hero, chain(PERSEVERANCE, SLASH)]])
        expect(blows).toBe(2)
    })

    test("a slash that hurts an enemy → played once", () => {
        const on = battle()
        const hero = unit(on, 3, 4)
        unit(on, 3, 3, { team: MONSTERS, hearts: Heart.many(RED_HEART, 30) })
        let blows = 0
        hero.attacking.add(() => blows++)
        play(on, [[hero, chain(PERSEVERANCE, SLASH)]])
        expect(blows).toBe(1)
    })
})

describe("Coup énervé", () => {
    test("a slash that hurts an enemy → the enemy is shoved away from the hero", () => {
        const on = battle()
        const hero = unit(on, 3, 4)
        const enemy = unit(on, 3, 3, { team: MONSTERS, hearts: Heart.many(RED_HEART, 30) })
        play(on, [[hero, chain(ANGRY_BLOW, SLASH)]])
        expect(enemy.position.y).toBeLessThan(2.5)
    })
})

describe("Charge enivrée", () => {
    test("a slash that hurts an enemy → the hero goes ahead a stride", () => {
        const on = battle()
        const hero = unit(on, 3, 5)
        unit(on, 3, 4, { team: MONSTERS, hearts: Heart.many(RED_HEART, 30) })
        play(on, [[hero, chain(DRUNKEN_CHARGE, SLASH)]])
        expect(hero.position.y).toBeLessThan(5)
    })
})

describe("Résonance", () => {
    test("a slash with two slashes after it → the first is played three times, the others once", () => {
        const on = battle()
        const hero = unit(on, 3, 6)
        unit(on, 1, 1, { team: MONSTERS })
        let blows = 0
        hero.attacking.add(() => blows++)
        play(on, [[hero, chain(RESONANCE, SLASH, SLASH, SLASH)]])
        expect(blows).toBe(5)
    })

    test("a slash with nothing akin after it → played once", () => {
        const on = battle()
        const hero = unit(on, 3, 6)
        unit(on, 1, 1, { team: MONSTERS })
        let blows = 0
        hero.attacking.add(() => blows++)
        play(on, [[hero, chain(RESONANCE, THRUST)]])
        expect(blows).toBe(1)
    })
})
