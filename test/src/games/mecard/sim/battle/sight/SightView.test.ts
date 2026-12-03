import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"

import { battle, HEROES, MONSTERS, unit } from "../../fixtures"

/** A hero seeing 3 meters, at the bottom, and a foe at the top, out of its sight. */
function farApart() {
    const on = battle()
    const hero = unit(on, 1, 6)
    const foe = unit(on, 1, 1, { team: MONSTERS })
    hero.stats.sightRange.base = 3
    return { on, hero, foe }
}

// --- Tests ---

describe("Battle.sightView", () => {
    test("a battle that reads the same → the same view", () => {
        const { on } = farApart()
        expect(on.sightView()).toBe(on.sightView())
    })

    test("a unit moved → a new view, the one given before unchanged", () => {
        const { on, hero, foe } = farApart()
        const before = on.sightView()
        hero.position = new Vector2(1, 3)
        const after = on.sightView()
        expect(after).not.toBe(before)
        expect(after.seen(HEROES).has(foe)).toBe(true)
        expect(before.seen(HEROES).has(foe)).toBe(false)
    })

    test("a stat of sight changed → a new view", () => {
        const { on, hero } = farApart()
        const before = on.sightView()
        hero.stats.sightRange.base = 6
        expect(on.sightView()).not.toBe(before)
    })
})

describe("SightView.fieldsAt", () => {
    test("a unit taken elsewhere → its outline moved, what is seen unchanged", () => {
        const { on, hero, foe } = farApart()
        const view = on.sightView()
        const moved = view.fieldsAt(HEROES, hero, { position: new Vector2(1, 3), direction: hero.direction })
        expect(moved.get(hero)?.[0]).toEqual(new Vector2(1, 3))
        expect(view.fields(HEROES).get(hero)?.[0]).toEqual(new Vector2(1, 6))
        expect(view.seen(HEROES).has(foe)).toBe(false)
    })
})
