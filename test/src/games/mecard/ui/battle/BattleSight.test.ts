import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { BattleScene } from "@game/core-src/games/mecard/ui/battle/BattleScene"
import { BattleSight } from "@game/core-src/games/mecard/ui/battle/BattleSight"

import { battle, HEROES, MONSTERS, unit } from "../../sim/fixtures"

/** A hero seeing 3 meters and a foe out of its sight, shown on a scene read once. */
function watched() {
    const on = battle()
    const hero = unit(on, 1, 6)
    const foe = unit(on, 1, 1, { team: MONSTERS })
    hero.stats.sightRange.base = 3
    const scene = new BattleScene()
    scene.resync(on)
    const sight = new BattleSight()
    sight.update(scene, HEROES, 0)
    return { on, hero, foe, scene, sight }
}

/** A hero and a foe seeing 3 meters each, near enough for the hero to see the foe. */
function faced() {
    const on = battle()
    const hero = unit(on, 1, 6)
    const foe = unit(on, 1, 4, { team: MONSTERS })
    hero.stats.sightRange.base = 3
    foe.stats.sightRange.base = 3
    const scene = new BattleScene()
    scene.resync(on)
    const sight = new BattleSight()
    sight.update(scene, HEROES, 0)
    return { hero, foe, scene, sight }
}

// --- Tests ---

describe("BattleSight", () => {
    test("a unit shown where it would see a foe, the battle not having it there → the foe not shown", () => {
        const { hero, foe, scene, sight } = watched()
        scene.gliding = hero
        scene.change(hero, shown => shown.position = new Vector2(1, 2), false)
        sight.update(scene, HEROES, 0)
        expect(sight.seen(foe)).toBe(false)
    })

    test("a unit on its way → its zone where it is shown", () => {
        const { hero, scene, sight } = watched()
        scene.gliding = hero
        scene.change(hero, shown => shown.position = new Vector2(1, 4), false)
        sight.update(scene, HEROES, 0)
        expect(sight.fields?.get(hero)?.[0]).toEqual(new Vector2(1, 4))
    })

    test("its way over → the zones of the battle itself", () => {
        const { hero, scene, sight } = watched()
        scene.gliding = hero
        scene.change(hero, shown => shown.position = new Vector2(1, 4), false)
        sight.update(scene, HEROES, 0)
        scene.gliding = null
        sight.update(scene, HEROES, 0)
        expect(sight.fields).toBe(scene.sight?.fields(HEROES))
    })

    test("a foe showing whose sight is limited → its zone from where it stands", () => {
        const { foe, sight } = faced()
        expect(sight.fieldOf(foe)?.[0]).toEqual(new Vector2(1, 4))
    })

    test("a foe out of sight → no zone", () => {
        const { foe, sight } = watched()
        expect(sight.fieldOf(foe)).toBeUndefined()
    })

    test("a foe on its way → its zone where it is shown", () => {
        const { foe, scene, sight } = faced()
        sight.fieldOf(foe)
        scene.gliding = foe
        scene.change(foe, shown => shown.position = new Vector2(1, 3), false)
        sight.update(scene, HEROES, 0)
        expect(sight.fieldOf(foe)?.[0]).toEqual(new Vector2(1, 3))
    })

    test("the zone of a foe asked → the veil still cut from the team watching alone", () => {
        const { hero, foe, sight } = faced()
        sight.fieldOf(foe)
        expect([...sight.fields?.keys() ?? []]).toEqual([hero])
    })
})
