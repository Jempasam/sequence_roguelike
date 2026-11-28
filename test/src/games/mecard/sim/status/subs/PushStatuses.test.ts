import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { DamageType } from "@game/core-src/games/mecard/sim/battle/DamageType"
import * as Pushing from "@game/core-src/games/mecard/sim/battle/mecanic/push"
import { CRACKED } from "@game/core-src/games/mecard/sim/status/subs/Crack"
import { DRESSED } from "@game/core-src/games/mecard/sim/status/subs/Dressing"
import { HEAVY } from "@game/core-src/games/mecard/sim/status/subs/Heaviness"

import { battle, unit } from "../../fixtures"

// --- Tests ---

describe("Dressing", () => {
    test("three levels applied → they are spent and a heart is healed", () => {
        const on = battle()
        const hero = unit(on, 3, 3)
        hero.hearts.damage(2, DamageType.PHYSICAL, null)
        const before = hero.life
        on.applyStatus(hero, DRESSED, 2)
        expect(hero.statuses.get(DRESSED)?.level).toBe(2)
        on.applyStatus(hero, DRESSED, 1)
        expect(hero.statuses.has(DRESSED)).toBe(false)
        expect(hero.life).toBe(before + 1)
    })

    test("four levels applied → one level stays", () => {
        const on = battle()
        const hero = unit(on, 3, 3)
        on.applyStatus(hero, DRESSED, 4)
        expect(hero.statuses.get(DRESSED)?.level).toBe(1)
    })
})

describe("Heaviness", () => {
    test("a heavy pusher → its violent push goes farther by its level", () => {
        const on = battle()
        const pusher = unit(on, 0, 0)
        const shoved = unit(on, 3, 6)
        on.applyStatus(pusher, HEAVY, 2)
        Pushing.shoveViolently({
            battle: on, by: pusher, target: shoved, direction: Vector2.UP, distance: 1, damage: 1,
            atOnce: true,
        })
        expect(shoved.position.y).toBeCloseTo(3, 1)
    })
})

describe("Crack", () => {
    test("a cracked unit hit by a shoved one → the wound takes its level more", () => {
        const on = battle()
        const pusher = unit(on, 0, 0)
        const shoved = unit(on, 3, 4)
        const struck = unit(on, 3, 3)
        on.applyStatus(struck, CRACKED, 2)
        const before = struck.life
        Pushing.shoveViolently({
            battle: on, by: pusher, target: shoved, direction: Vector2.UP, distance: 2, damage: 1,
        })
        expect(before - struck.life).toBe(3)
    })
})
