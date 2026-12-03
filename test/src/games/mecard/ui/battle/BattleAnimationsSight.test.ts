import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import * as Walk from "@game/core-src/games/mecard/sim/battle/mecanic/walk"
import { BLEEDING } from "@game/core-src/games/mecard/sim/status/subs/Wounds"
import { BattleScene } from "@game/core-src/games/mecard/ui/battle/BattleScene"

import { battle, HEROES, MONSTERS, unit } from "../../sim/fixtures"
import { Replay } from "./replay"

/** A hero seeing 3 meters and a foe 5 meters ahead of it, watched by a replay at rest. */
function watched() {
    const on = battle()
    const hero = unit(on, 1, 6)
    const foe = unit(on, 1, 1, { team: MONSTERS })
    hero.stats.sightRange.base = 3
    const scene = new BattleScene()
    const replay = new Replay(scene, on)
    const sees = (): boolean => scene.sight?.seen(HEROES).has(foe) ?? false
    return { on, hero, foe, scene, replay, sees }
}

// --- Tests ---

describe("BattleAnimations, the sight", () => {
    test("a walk that brings a foe into sight → seen once the replay reaches that stride", async() => {
        const { on, hero, replay, sees } = watched()
        // Half a second of walk: the foe comes into sight past the middle of it.
        Walk.travel({ battle: on, unit: hero }, Vector2.UP, 2)
        expect(sees()).toBe(false)
        await replay.frame(0.2)
        expect(sees()).toBe(false)
        await replay.frame(0.25)
        expect(sees()).toBe(true)
    })

    test("a walk over → the sight of the battle as it is, no glide left", async() => {
        const { on, hero, scene, replay } = watched()
        Walk.travel({ battle: on, unit: hero }, Vector2.UP, 2)
        await replay.played()
        expect(scene.sight).toBe(on.sightView())
        expect(scene.gliding).toBeNull()
    })

    test("a bleeding unit watched on its walk → a single heart lost", () => {
        const { on, hero } = watched()
        const held = (): number => hero.hearts.all.filter(heart => !heart.isEmpty).length
        on.applyStatus(hero, BLEEDING, 1)
        const before = held()
        Walk.travel({ battle: on, unit: hero }, Vector2.UP, 2)
        expect(held()).toBe(before - 1)
    })
})
