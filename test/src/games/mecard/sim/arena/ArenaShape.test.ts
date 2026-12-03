import { describe, expect, test } from "vitest"
import { ArenaShape, MAX_ARENA_SIDE } from "@game/core-src/games/mecard/sim/arena/ArenaShape"
import type { Loop } from "@game/core-src/games/mecard/sim/arena/ArenaShape"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Box } from "@game/core-src/games/mecard/sim/battle/hitbox/Box"
import { Disk } from "@game/core-src/games/mecard/sim/battle/hitbox/Disk"

// --- Fixture builders ---

/** The loop through some points, each reached by a straight side. */
function through(...points: readonly (readonly [number, number])[]): Loop {
    return { points: points.map(([x, y]) => ({ at: new Vector2(x, y) })) }
}

const SQUARE = through([0, 0], [8, 0], [8, 8], [0, 8])

const PILLAR = { center: new Vector2(4, 4), radius: 1 }

/** A square of 8 meters whose top left corner is rounded, around a center two meters in. */
const ROUNDED: Loop = {
    points: [
        { at: new Vector2(2, 0), center: new Vector2(2, 2) },
        { at: new Vector2(8, 0) }, { at: new Vector2(8, 8) }, { at: new Vector2(0, 8) },
        { at: new Vector2(0, 2) },
    ],
}

// --- Tests ---

describe("a shape refused", () => {
    test.each([
        { what: "two corners", outline: through([0, 0], [4, 0]), holes: [], told: "three corners" },
        { what: "sides that cross", outline: through([0, 0], [4, 4], [4, 0], [0, 4]), holes: [], told: "cross" },
        {
            what: "a hole out of the floor", outline: SQUARE,
            holes: [through([9, 1], [10, 1], [10, 2])], told: "within its floor",
        },
        {
            what: "a pillar across a side", outline: SQUARE,
            holes: [{ center: new Vector2(8, 4), radius: 1 }], told: "within its floor",
        },
        {
            what: "an arc with ends unequally far",
            outline: {
                points: [
                    { at: new Vector2(2, 0), center: new Vector2(3, 2) }, { at: new Vector2(8, 0) },
                    { at: new Vector2(0, 2) },
                ],
            },
            holes: [], told: "arc",
        },
        {
            what: "a side too long",
            outline: through([0, 0], [MAX_ARENA_SIDE + 1, 0], [0, 4]), holes: [], told: `${MAX_ARENA_SIDE}`,
        },
    ])("$what → told why", ({ outline, holes, told }) => {
        expect(() => new ArenaShape(outline, holes)).toThrow(told)
    })
})

describe("the box of a shape", () => {
    test("an outline away from the origin → moved to it, its holes with it", () => {
        const shape = new ArenaShape(
            through([3, 2], [11, 2], [11, 8], [3, 8]), [{ center: new Vector2(7, 5), radius: 1 }],
        )
        expect([shape.width, shape.height]).toEqual([8, 6])
        expect(shape.floorAt(new Vector2(1, 1))).toBe(true)
        expect(shape.floorAt(new Vector2(4, 3))).toBe(false)
    })
})

describe("holds", () => {
    const shape = new ArenaShape(SQUARE, [PILLAR])

    test.each([
        { where: "the floor", x: 1, y: 1, held: true },
        { where: "a side", x: 0, y: 4, held: true },
        { where: "out of the outline", x: -1, y: 4, held: false },
        { where: "a pillar", x: 4, y: 4.5, held: false },
    ])("a point on $where → held: $held", ({ x, y, held }) => {
        expect(shape.holds(new Vector2(x, y), 0)).toBe(held)
    })

    test("a disc against a side or a pillar, rounding and all → held, one over it → not", () => {
        expect(shape.holds(new Vector2(8 - 0.35, 7), 0.35)).toBe(true)
        expect(shape.holds(new Vector2(5.35, 4), 0.35)).toBe(true)
        expect(shape.holds(new Vector2(7.8, 7), 0.35)).toBe(false)
        expect(shape.holds(new Vector2(5.2, 4), 0.35)).toBe(false)
    })

    test("past a rounded corner → no floor, within it → floor", () => {
        const rounded = new ArenaShape(ROUNDED)
        expect(rounded.floorAt(new Vector2(0.2, 0.2))).toBe(false)
        expect(rounded.floorAt(new Vector2(0.8, 0.8))).toBe(true)
    })
})

describe("nearest", () => {
    const shape = new ArenaShape(SQUARE, [PILLAR])

    test("a spot that holds the disc → kept", () => {
        const spot = new Vector2(1.2, 0.7)
        expect(shape.nearest(spot, 0.35)).toBe(spot)
    })

    test.each([
        { from: "the middle of a pillar", at: new Vector2(4, 4), within: 1.7 },
        { from: "far outside", at: new Vector2(20, 4), within: 12.7 },
    ])("a spot in $from → the closest floor that holds the disc", ({ at, within }) => {
        const spot = shape.nearest(at, 0.35)
        expect(shape.holds(spot, 0.35)).toBe(true)
        expect(spot.distance(at)).toBeLessThanOrEqual(within)
    })
})

describe("starts", () => {
    const shape = new ArenaShape(SQUARE, [PILLAR])

    test("from the bottom → spots of the floor, apart, from the bottom row", () => {
        const spots = shape.starts(true, 5)
        expect(spots).toHaveLength(5)
        expect(spots[0].y).toBe(7.5)
        for(const spot of spots) expect(shape.holds(spot, 0.5)).toBe(true)
        expect(new Set(spots.map(String)).size).toBe(5)
    })

    test("from the top → from the top row", () => {
        expect(shape.starts(false, 1)[0].y).toBe(0.5)
    })
})

describe("walls", () => {
    test("each straight side → a thin box past it, which a disc touching the floor edge is clear of", () => {
        const walls = new ArenaShape(SQUARE).walls()
        expect(walls).toHaveLength(4)
        const disk = new Disk(0.35)
        const touching = { position: new Vector2(4, 0.35), direction: Vector2.UP }
        for(const wall of walls){
            expect(wall.hitbox).toBeInstanceOf(Box)
            expect(disk.gap(touching, wall.hitbox, wall)).toBeGreaterThan(-1e-9)
            expect(new ArenaShape(SQUARE).floorAt(wall.position)).toBe(false)
        }
    })

    test("a round pillar → a disc", () => {
        const round = new ArenaShape(SQUARE, [PILLAR]).walls().at(-1)!
        expect(round.hitbox).toBeInstanceOf(Disk)
        expect(round.position).toEqual(PILLAR.center)
    })
})

describe("floorSpans", () => {
    const shape = new ArenaShape(SQUARE, [through([3, 3], [5, 3], [5, 5], [3, 5])])

    test("a line across a hole → the floor on each side of it", () => {
        expect(shape.floorSpans(true, 4)).toEqual([[0, 3], [5, 8]])
        expect(shape.floorSpans(false, 1)).toEqual([[0, 8]])
    })
})

describe("a shape saved", () => {
    test("read back → the same loops", () => {
        const shape = new ArenaShape(ROUNDED, [PILLAR])
        const read = ArenaShape.load(JSON.parse(JSON.stringify(shape.save())))
        expect(read.loops).toEqual(shape.loops)
        expect(read.walls()).toHaveLength(shape.walls().length)
    })
})
