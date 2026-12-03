import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import type { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { UNIT_RADIUS } from "@game/core-src/games/mecard/sim/battle/Unit"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"

import * as Walk from "../../../../../../../../core/src/games/mecard/sim/battle/mecanic/walk"
import { battle, unit } from "../../../fixtures"

const STRIDE = Walk.WALK_SPEED / 60

/** The heights a unit stands at, stride after stride, walking up until a stride falls short. */
function walkUp(on: Battle, walker: Unit): number[] {
    const heights = [walker.position.y]
    for(let i = 0; i < 45; i++){
        const gone = Walk.move(on, walker, Vector2.UP, STRIDE)
        heights.push(walker.position.y)
        if(gone.distance < STRIDE - Walk.TRAVEL_SLACK) break
    }
    return heights
}

// --- Tests ---

describe("Walk.move", () => {
    test.each([3, 3.01, 3.02, 3.03])("walk into a unit from %f → it stops at contact, never stepping back", y => {
        const on = battle()
        const walker = unit(on, 3, y)
        const obstacle = unit(on, 3, 1.5)
        const heights = walkUp(on, walker)
        expect(heights).toEqual([...heights].sort((a, b) => b - a))
        expect(walker.hitbox.gap(walker, obstacle.hitbox, obstacle)).toBeGreaterThanOrEqual(0)
        expect(walker.hitbox.gap(walker, obstacle.hitbox, obstacle)).toBeLessThan(STRIDE)
    })

    test("walk from an overlap, further in → it backs out once and stops", () => {
        const on = battle()
        const walker = unit(on, 3, 3)
        const obstacle = unit(on, 3, 1.5)
        const contact = 3 - walker.hitbox.gap(walker, obstacle.hitbox, obstacle)
        walker.position = new Vector2(3, contact - 0.05)
        const gone = Walk.travel({ battle: on, unit: walker }, Vector2.UP, 1)
        expect(gone.distance).toBe(0)
        expect(gone.struck).toEqual([obstacle])
        expect(gone.obstacle).toBe(obstacle)
        expect(walker.position.y).toBeGreaterThanOrEqual(contact - 0.000001)
    })

    test("walk between two units side by side → both are struck, told together", () => {
        const on = battle()
        const walker = unit(on, 3, 4)
        const left = unit(on, 2.6, 2)
        const right = unit(on, 3.4, 2)
        const told: (readonly Unit[])[] = []
        on.observers.of(Walk.BUMPED).add(({ struck }) => told.push(struck))
        const gone = Walk.travel({ battle: on, unit: walker }, Vector2.UP, 3)
        expect(gone.struck).toEqual([left, right])
        expect(told).toEqual([[left, right]])
    })

    test("stopped by a wall while brushing a unit → the unit is struck, nothing but the wall in the way", () => {
        const on = battle()
        const walker = unit(on, 3, 1.5)
        const brushed = unit(on, 3 + 2 * UNIT_RADIUS - 0.03, walker.radius)
        const gone = Walk.travel({ battle: on, unit: walker }, Vector2.UP, 3)
        expect(gone.struck).toEqual([brushed])
        expect(gone.obstacle).toBeNull()
    })

    test("brushing a unit without being stopped → nothing struck", () => {
        const on = battle()
        const walker = unit(on, 3, 4)
        unit(on, 3 + 2 * UNIT_RADIUS - 0.03, 2)
        const gone = Walk.travel({ battle: on, unit: walker }, Vector2.UP, 3)
        expect(gone.distance).toBeCloseTo(3)
        expect(gone.struck).toEqual([])
    })

    test("walk brushing past a body → it goes the whole way", () => {
        const on = battle()
        const walker = unit(on, 3, 4)
        const obstacle = unit(on, 3, 2)
        const touching = 2 - walker.hitbox.gap(walker, obstacle.hitbox, obstacle)
        walker.position = new Vector2(3 + touching - 0.04, 4)
        const gone = Walk.travel({ battle: on, unit: walker }, Vector2.UP, 3)
        expect(gone.distance).toBeCloseTo(3)
        expect(walker.position.y).toBeCloseTo(1)
    })
})
