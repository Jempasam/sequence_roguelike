import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"

import * as Pushing from "../../../../../../../../core/src/games/mecard/sim/battle/mecanic/push"
import { battle, unit } from "../../../fixtures"

// --- Tests ---

describe("Pushing.shoveViolently", () => {
    test("a unit shoved into another → told shocked, with the unit and the one it struck", () => {
        const on = battle()
        const shoved = unit(on, 3, 4)
        const struck = unit(on, 3, 3)
        const pusher = unit(on, 0, 0)
        const shocks: [Unit, Unit][] = []
        on.observers.of(Pushing.SHOCKED).add(({ unit: mover, struck: hit }) => shocks.push([mover, hit]))
        Pushing.shoveViolently({
            battle: on, by: pusher, target: shoved, direction: Vector2.UP, distance: 2, damage: 1,
        })
        expect(shocks[0]).toEqual([shoved, struck])
    })

    test("a unit shoved into two at once → it pays for each, each of them once, and both are shoved", () => {
        const on = battle()
        const shoved = unit(on, 3, 5)
        const left = unit(on, 2.6, 4)
        const right = unit(on, 3.4, 4)
        const pusher = unit(on, 0, 0)
        const lives = [shoved.life, left.life, right.life]
        Pushing.shoveViolently({
            battle: on, by: pusher, target: shoved, direction: Vector2.UP, distance: 2, damage: 1,
        })
        expect([shoved.life, left.life, right.life]).toEqual([lives[0] - 2, lives[1] - 1, lives[2] - 1])
        expect(left.position.x).toBeLessThan(2.6)
        expect(right.position.x).toBeGreaterThan(3.4)
    })

    test("a pusher hearing its violent shove go farther → the unit goes that much farther", () => {
        const on = battle()
        const pusher = unit(on, 0, 0)
        const shoved = unit(on, 3, 5)
        pusher.observers.of(Pushing.OUTGOING_VIOLENT_SHOVE).add(going => { going.distance += 1 })
        Pushing.shoveViolently({
            battle: on, by: pusher, target: shoved, direction: Vector2.UP, distance: 1, damage: 1,
            atOnce: true,
        })
        expect(shoved.position.y).toBeCloseTo(3, 1)
    })

    test("a unit shoved into nothing → not told shocked", () => {
        const on = battle()
        const shoved = unit(on, 3, 4)
        const pusher = unit(on, 0, 0)
        let shocks = 0
        on.observers.of(Pushing.SHOCKED).add(() => shocks++)
        Pushing.shoveViolently({
            battle: on, by: pusher, target: shoved, direction: Vector2.UP, distance: 1, damage: 1,
        })
        expect(shocks).toBe(0)
    })
})
