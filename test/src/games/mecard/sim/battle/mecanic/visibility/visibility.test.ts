import { describe, expect, test } from "vitest"
import { ModifierKey } from "@game/core-src/games/mecard/sim/base/Attribute"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import * as Areas from "@game/core-src/games/mecard/sim/battle/area/Areas"
import { DamageType } from "@game/core-src/games/mecard/sim/battle/DamageType"
import { isLost } from "@game/core-src/games/mecard/sim/battle/sight/sight"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import { viewFor } from "@game/core-src/games/mecard/sim/ai/UnitController"
import { placeBearTrap } from "@game/core-src/games/mecard/sim/hazard/subs/BearTrap"
import { HIDDEN_STATUS } from "@game/core-src/games/mecard/sim/status/subs/Hidden"

import * as Visibility from "../../../../../../../../core/src/games/mecard/sim/battle/mecanic/visibility"
import * as Walk from "../../../../../../../../core/src/games/mecard/sim/battle/mecanic/walk"
import { battle, MONSTERS, unit, withPillars } from "../../../fixtures"

describe("the hidden status", () => {
    test("on a foe in plain view → not aimed at, still touched by a zone", () => {
        const on = battle()
        const hero = unit(on, 3, 6)
        const foe = unit(on, 3, 1, { team: MONSTERS })
        on.applyStatus(foe, HIDDEN_STATUS, 2)
        expect(on.enemiesOf(hero)).toEqual([])
        expect(on.fetch(Areas.circle(foe.position, 0.5))).toEqual([foe])
    })

    test("its unit attacks, touching nobody → gone, the unit aimed at again", () => {
        const on = battle()
        const hero = unit(on, 3, 6)
        const foe = unit(on, 3, 1, { team: MONSTERS })
        on.applyStatus(foe, HIDDEN_STATUS, 2)
        on.strike(foe, Areas.circle(new Vector2(0.5, 0.5), 0.2), 1, DamageType.PHYSICAL)
        expect(foe.statusOf(HIDDEN_STATUS)).toBeUndefined()
        expect(on.enemiesOf(hero)).toEqual([foe])
    })
})

describe("Visibility.conceal", () => {
    test("two causes on a unit → told concealed once, and revealed once both are gone", () => {
        const on = battle()
        const hidden = unit(on, 3, 3)
        const told: string[] = []
        on.observers.of(Visibility.CONCEALED).add(() => told.push("concealed"))
        on.observers.of(Visibility.REVEALED).add(() => told.push("revealed"))
        const ctx = { battle: on, unit: hidden }
        const first = Visibility.conceal(ctx, new ModifierKey("first"))
        const second = Visibility.conceal(ctx, new ModifierKey("second"))
        first()
        expect(told).toEqual(["concealed"])
        second()
        second()
        expect(told).toEqual(["concealed", "revealed"])
        expect(hidden.concealed).toBe(false)
    })
})

describe("Visibility.watchSight", () => {
    test("a foe walks behind a pillar and back → lost, then spotted, then nothing once stopped", () => {
        const on = withPillars(battle(), { center: new Vector2(3, 3.5), radius: 0.5 })
        const viewer = unit(on, 3, 6)
        const foe = unit(on, 1, 2, { team: MONSTERS })
        const told: [string, Unit][] = []
        viewer.observers.of(Visibility.SPOTTED).add(({ unit: other }) => told.push(["spotted", other]))
        viewer.observers.of(Visibility.LOST_SIGHT).add(({ unit: other }) => told.push(["lost", other]))
        const stop = Visibility.watchSight({ battle: on, unit: viewer })
        Walk.move(on, foe, Vector2.RIGHT, 2)
        expect(told).toEqual([["lost", foe]])
        Walk.move(on, foe, Vector2.LEFT, 2)
        expect(told).toEqual([["lost", foe], ["spotted", foe]])
        stop()
        Walk.move(on, foe, Vector2.RIGHT, 2)
        expect(told).toHaveLength(2)
    })
})

describe("a bear trap", () => {
    test("seen from the other team → lost to the view", () => {
        const on = battle()
        const owner = unit(on, 3, 6)
        const foe = unit(on, 3, 1, { team: MONSTERS })
        const trap = placeBearTrap(on, owner, new Vector2(3, 3))!
        on.startRound()
        const { view } = viewFor(on, foe)
        expect(isLost(view.units[on.units.indexOf(trap)])).toBe(true)
        expect(isLost(view.units[on.units.indexOf(owner)])).toBe(false)
    })

    test("walked onto by a foe that does not see it → it snaps all the same", () => {
        const on = battle()
        const owner = unit(on, 3, 6)
        const foe = unit(on, 3, 1, { team: MONSTERS })
        placeBearTrap(on, owner, new Vector2(3, 3))
        const life = foe.life
        Walk.move(on, foe, Vector2.DOWN, 2)
        expect(foe.life).toBeLessThan(life)
    })
})
