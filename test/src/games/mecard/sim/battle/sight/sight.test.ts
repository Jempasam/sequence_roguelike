import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import * as Areas from "@game/core-src/games/mecard/sim/battle/area/Areas"

import { battle, MONSTERS, unit, withPillars } from "../../fixtures"

/** A hero at the bottom and a foe at the top, a pillar standing between them. */
function behindPillar() {
    const on = withPillars(battle(), { center: new Vector2(3, 3.5), radius: 0.5 })
    const hero = unit(on, 3, 6)
    const foe = unit(on, 3, 1, { team: MONSTERS })
    return { on, hero, foe }
}

describe("Battle.enemiesOf", () => {
    test("a pillar in the way with no fog → the foe aimed at", () => {
        const { on, hero, foe } = behindPillar()
        on.fog = false
        expect(on.enemiesOf(hero)).toEqual([foe])
    })

    test("a pillar in the way, fog by default → the foe not aimed at", () => {
        const { on, hero } = behindPillar()
        expect(on.enemiesOf(hero)).toEqual([])
    })

    test("an ally sees past the pillar → the foe aimed at by the whole team", () => {
        const { on, hero, foe } = behindPillar()
        unit(on, 0.5, 1)
        expect(on.enemiesOf(hero)).toEqual([foe])
    })

    test("a foe beyond the range of sight → not aimed at", () => {
        const on = battle()
        const hero = unit(on, 3, 6)
        const foe = unit(on, 3, 1, { team: MONSTERS })
        hero.stats.sightRange.base = 2
        expect(on.enemiesOf(hero)).toEqual([])
        hero.stats.sightRange.base = 5
        expect(on.enemiesOf(hero)).toEqual([foe])
    })

    test("a foe behind a narrow sight → not aimed at", () => {
        const on = battle()
        const hero = unit(on, 3, 3)
        unit(on, 3, 6, { team: MONSTERS })
        hero.stats.sightAngle.base = 90
        expect(on.enemiesOf(hero)).toEqual([])
    })

    test("a foe not seen → still counted among the opponents, and touched by a zone", () => {
        const { on, hero, foe } = behindPillar()
        expect(on.opponentsOf(hero)).toEqual([foe])
        expect(on.fetch(Areas.circle(foe.position, 0.5))).toEqual([foe])
    })
})

describe("Battle.lookingThrough", () => {
    test("→ the bodies the team does not see are in nothing's way, only while it reads", () => {
        const { on, hero, foe } = behindPillar()
        expect(on.lookingThrough(hero.team, () => on.bodies.includes(foe))).toBe(false)
        expect(on.bodies).toContain(foe)
    })
})
