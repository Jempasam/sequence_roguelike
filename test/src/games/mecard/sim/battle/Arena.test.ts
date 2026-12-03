import { describe, expect, test } from "vitest"
import { templateShape } from "@game/core-src/games/mecard/sim/arena/templateShape"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { visual } from "@game/core-src/games/mecard/sim/base/Visual"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { Box } from "@game/core-src/games/mecard/sim/battle/hitbox/Box"
import { summonableSpots } from "@game/core-src/games/mecard/sim/battle/mecanic/summon"
import * as Turn from "@game/core-src/games/mecard/sim/battle/mecanic/turn"
import * as Walk from "@game/core-src/games/mecard/sim/battle/mecanic/walk"
import { pathTo } from "@game/core-src/games/mecard/sim/battle/pathfinding"
import { Physics } from "@game/core-src/games/mecard/sim/battle/physics/Physics"
import { CAST_STEP } from "@game/core-src/games/mecard/sim/battle/physics/settings"
import { seenAmong } from "@game/core-src/games/mecard/sim/battle/sight/sight"
import { SHADOW_STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/ShadowStep"
import { reflected } from "@game/core-src/games/mecard/sim/card/subs/tools/reflection"

import { chain, HEROES, MONSTERS, play, unit } from "../fixtures"

// --- Fixture builders ---

/**
 * A floor of 7 by 7 with a wall of 3 by 1 across its middle, its top corners cut along diagonals, its bottom
 * ones rounded.
 */
const ROWS = [
    "/MMMMM\\",
    "MMMMMMM",
    "MMMMMMM",
    "MM###MM",
    "MMMMMMM",
    "MMMMMMM",
    "(MMMMM)",
]

/** A battle in the arena of the rows. */
function walled(): Battle {
    return new Battle(Arena.shaped(templateShape(ROWS), visual("pierre")), 1)
}

// --- Tests ---

describe("the walls of an arena", () => {
    test("a shaped arena → those of its shape, and no unit for them", () => {
        const on = walled()
        expect(on.arena.walls).toHaveLength(on.arena.shape!.walls().length)
        expect(on.arena.walls.length).toBeGreaterThan(8)
        expect(on.units).toEqual([])
    })

    test("a plain rectangle → none", () => {
        expect(new Arena(7, 7).walls).toEqual([])
    })

    test("saved and loaded → the same shape, look and walls", () => {
        const on = walled()
        unit(on, 3.5, 5.5)
        const copy = on.clone()
        expect(copy.arena.shape?.loops).toEqual(on.arena.shape?.loops)
        expect(copy.arena.look?.visual).toBe("pierre")
        expect(copy.arena.walls).toHaveLength(on.arena.walls.length)
    })
})

describe("a wall across the way", () => {
    test("a spot over it → no room there, and none to summon", () => {
        const on = walled()
        const hero = unit(on, 3.5, 5.5)
        expect(on.free(new Vector2(3.5, 3.5), hero)).toBe(false)
        const spots = [new Vector2(3.5, 3.5), new Vector2(1.5, 5.5)]
        expect(summonableSpots(on, hero, spots)).toEqual([spots[1]])
    })

    test("a spot past a cut corner, far from its side → no room there", () => {
        const on = walled()
        const hero = unit(on, 3.5, 5.5)
        expect(on.free(new Vector2(0.1, 0.1), hero)).toBe(false)
    })

    test("a walk into it → stops against it, running into no unit", () => {
        const on = walled()
        const hero = unit(on, 3.5, 5.5)
        const trip = Walk.spot(on, hero, hero.position, Vector2.UP, 3)
        // It stops at the last stride of the way that touched nothing.
        expect(trip.to.y).toBeGreaterThanOrEqual(4 + hero.radius - 1e-9)
        expect(trip.to.y).toBeLessThan(4 + hero.radius + 2 * CAST_STEP)
        expect(trip.obstacle).toBeNull()
    })

    test("a walk into a diagonal → stops against it", () => {
        const on = walled()
        const hero = unit(on, 1.8, 1.8)
        const trip = Walk.spot(on, hero, hero.position, new Vector2(-1, -1).normalized!, 4)
        const apart = (trip.to.x + trip.to.y - 1) * Math.SQRT1_2
        expect(apart).toBeGreaterThanOrEqual(hero.radius - 1e-9)
        expect(apart).toBeLessThan(hero.radius + 2 * CAST_STEP)
    })

    test("a walk into a rounded corner → stops against it", () => {
        const on = walled()
        const hero = unit(on, 2, 5)
        const trip = Walk.spot(on, hero, hero.position, new Vector2(-1, 1).normalized!, 4)
        const apart = 1 - trip.to.distance(new Vector2(1, 6))
        expect(apart).toBeGreaterThanOrEqual(hero.radius - 0.02)
        expect(apart).toBeLessThan(hero.radius + 2 * CAST_STEP)
    })

    test("a line into it → stops there, meeting no one behind", () => {
        const on = walled()
        const hero = unit(on, 3.5, 5.5)
        unit(on, 3.5, 1.5, { team: MONSTERS })
        const hit = on.ray(hero, 10)
        expect(hit.unit).toBeNull()
        expect(hit.end.y).toBeCloseTo(4)
    })

    test("between two units → neither sees the other in the fog, both do without it", () => {
        const on = walled()
        unit(on, 3.5, 5.5)
        const foe = unit(on, 3.5, 1.5, { team: MONSTERS })
        expect(seenAmong(HEROES, [foe], on.units, true, on.arena)).toEqual([])
        expect(seenAmong(HEROES, [foe], on.units, false, on.arena)).toEqual([foe])
    })

    test("in front of an eye → its field ends on it, only in the fog", () => {
        const on = walled()
        const hero = unit(on, 3.5, 5.5)
        const reaches = (walled: boolean): boolean => Physics.scope(() => {
            const group = Physics.create({ bodies: [], arena: on.arena, walled })
            return Physics.field(group, hero).some(point => point.y < 3 && Math.abs(point.x - 3.5) < 0.2)
        })
        expect(reaches(true)).toBe(false)
        expect(reaches(false)).toBe(true)
    })

    test("between a unit and its target → the way goes around, on the floor", () => {
        const on = walled()
        const walker = unit(on, 3.5, 5.5)
        const target = unit(on, 3.5, 1.5, { team: MONSTERS })
        const path = pathTo(on, walker, walker.position, target)
        expect(path.length).toBeGreaterThan(1)
        for(const point of path) expect(on.arena.inside(point)).toBe(true)
    })

    test("a turn that would bring a long body into it → moved out of it, or refused", () => {
        const on = walled()
        const long = on.add({
            name: "Long", team: HEROES, controller: "player", position: new Vector2(3.5, 4.4),
            direction: Vector2.RIGHT, hearts: [], decks: [[]], hitbox: new Box(1.6, 0.5),
        })
        const turned = Turn.spot(on, long, Vector2.UP)
        for(const wall of turned ? on.arena.walls : []){
            expect(long.hitbox.gap(turned!, wall.hitbox, wall)).toBeGreaterThan(-1e-9)
        }
    })

    test("a bounce against it → mirrored across its face", () => {
        const way = reflected(walled(), new Vector2(3.5, 4.01), Vector2.UP, 0, 0.02, null)
        expect(way?.x).toBeCloseTo(0)
        expect(way?.y).toBeCloseTo(1)
    })
})

describe("SHADOW_STEP in a shaped arena", () => {
    test("the edge of the floor → comes back by the opposite one, and goes on", () => {
        const on = walled()
        const hero = unit(on, 1.5, 1)
        unit(on, 6.5, 1.5, { team: MONSTERS })
        play(on, [[hero, chain(SHADOW_STEP)]])
        expect(hero.position.x).toBeCloseTo(1.5)
        expect(hero.position.y).toBeCloseTo(7 - hero.radius - 2, 1)
        expect(on.arena.inside(hero.position, hero.radius)).toBe(true)
    })
})
