import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { pathTo } from "@game/core-src/games/mecard/sim/battle/pathfinding"
import { PATH_AIM } from "@game/core-src/games/mecard/sim/card/subs/movement/PathAim"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { HIDDEN_STATUS } from "@game/core-src/games/mecard/sim/status/subs/Hidden"
import type { Pillar } from "@game/core-src/games/mecard/sim/battle/Arena"

import { chain, MONSTERS, play, unit, withPillars } from "../fixtures"

/** A battle on an arena of 7 by 7 with pillars at some points, each 0.45 m wide. */
function among(...points: readonly (readonly [number, number])[]): Battle {
    const pillars: Pillar[] = points.map(([x, y]) => ({ center: new Vector2(x, y), radius: 0.45 }))
    return withPillars(new Battle(new Arena(7, 7), 1), ...pillars)
}

// --- Tests ---

describe("pathTo", () => {
    test("nothing in the way → straight to the target", () => {
        const on = among()
        const walker = unit(on, 1, 5)
        const target = unit(on, 5, 1, { team: MONSTERS })
        const path = pathTo(on, walker, walker.position, target)
        expect(path).toHaveLength(1)
        expect(path[0].distance(target.position)).toBe(0)
    })

    test("a pillar in the way → around it, then to the target", () => {
        const on = among([3.5, 3.5])
        const walker = unit(on, 3.5, 5.5)
        const target = unit(on, 3.5, 1.5, { team: MONSTERS })
        const path = pathTo(on, walker, walker.position, target)
        expect(path.length).toBeGreaterThan(1)
        expect(Math.abs(path[0].x - 3.5)).toBeGreaterThan(0.3)
        expect(path.at(-1)?.distance(target.position)).toBe(0)
    })

    test("an ally in the way → around it", () => {
        const on = among()
        const walker = unit(on, 3.5, 5.5)
        unit(on, 3.5, 3.5)
        const target = unit(on, 3.5, 1.5, { team: MONSTERS })
        expect(Math.abs(pathTo(on, walker, walker.position, target)[0].x - 3.5)).toBeGreaterThan(0.3)
    })

    test("a target walled in → as near as it gets", () => {
        const on = among([0.5, 2.2], [1.3, 1.3], [2.2, 0.5])
        const walker = unit(on, 5, 5)
        const target = unit(on, 0.5, 0.5, { team: MONSTERS })
        const path = pathTo(on, walker, walker.position, target)
        const end = path.at(-1)
        expect(end).toBeDefined()
        expect(end && end.distance(target.position)).toBeLessThan(walker.position.distance(target.position))
        expect(end && end.distance(target.position)).toBeGreaterThan(0)
    })

    test("the same battle twice → the same way", () => {
        const way = (): readonly Vector2[] => {
            const on = among([3, 3], [4, 2])
            const walker = unit(on, 3.5, 5.5)
            return pathTo(on, walker, walker.position, unit(on, 3.5, 0.5, { team: MONSTERS }))
        }
        expect(way()).toEqual(way())
    })
})

describe("PATH_AIM", () => {
    /** Play the card for a unit facing a way, its only foe hidden, so it has nobody to aim at. */
    function alone(on: Battle, x: number, y: number, way: Vector2): Vector2 {
        const walker = unit(on, x, y, { direction: way.normalized! })
        on.applyStatus(unit(on, 6.5, 6.5, { team: MONSTERS }), HIDDEN_STATUS, 3)
        play(on, [[walker, chain(PATH_AIM)]])
        return walker.direction
    }

    test("nobody in sight, a pillar ahead leaned past on the right → along it to the right", () => {
        expect(alone(among([3.5, 3.5]), 3.5, 5, new Vector2(0.2, -1)).x).toBeGreaterThan(0.5)
    })

    test("nobody in sight, a pillar ahead leaned past on the left → along it to the left", () => {
        expect(alone(among([3.5, 3.5]), 3.5, 5, new Vector2(-0.2, -1)).x).toBeLessThan(-0.5)
    })

    test("nobody in sight, a pillar faced square → along it to the right", () => {
        expect(alone(among([3.5, 3.5]), 3.5, 5, Vector2.UP).x).toBeCloseTo(1)
    })

    test("nobody in sight, a wall of the arena ahead → along it", () => {
        const facing = alone(among(), 3.5, 1, new Vector2(0.2, -1))
        expect(facing.x).toBeCloseTo(1)
        expect(facing.y).toBeCloseTo(0)
    })

    test("nobody in sight, in a corner → back out of it", () => {
        const facing = alone(among(), 0.6, 0.6, new Vector2(-1, -1))
        expect(facing.x).toBeGreaterThan(0)
        expect(facing.y).toBeGreaterThan(0)
    })

    test("nobody in sight, a pillar farther than a step → keeps its facing", () => {
        expect(alone(among([3.5, 3]), 3.5, 6.5, Vector2.UP)).toEqual(Vector2.UP)
    })

    test("a pillar in the way → faces around it, and the step goes there", () => {
        const on = among([3.5, 3.5])
        on.fog = false
        const walker = unit(on, 3.5, 5)
        unit(on, 3.5, 2, { team: MONSTERS })
        play(on, [[walker, chain(PATH_AIM, STEP)]])
        expect(Math.abs(walker.direction.x)).toBeGreaterThan(0.1)
        expect(Math.abs(walker.position.x - 3.5)).toBeGreaterThan(0.1)
    })

    test("no enemy at all → keeps its facing", () => {
        const on = among()
        const walker = unit(on, 1, 6, { direction: Vector2.RIGHT })
        play(on, [[walker, chain(PATH_AIM)]])
        expect(walker.direction).toEqual(Vector2.RIGHT)
    })

    test("its preview → the way as an arrow, and the facing it would take", () => {
        const on = among([3.5, 3.5])
        on.fog = false
        const walker = unit(on, 3.5, 5)
        unit(on, 3.5, 2, { team: MONSTERS })
        const [root] = chain(PATH_AIM).preview(on, walker)
        expect(root.preview?.indicators.map(indicator => indicator.kind)).toEqual(["arrow"])
        expect(root.preview?.pose.direction.x).not.toBe(0)
    })
})
