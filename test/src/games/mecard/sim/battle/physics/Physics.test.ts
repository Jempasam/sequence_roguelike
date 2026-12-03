import { describe, expect, test } from "vitest"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Box } from "@game/core-src/games/mecard/sim/battle/hitbox/Box"
import { Disk } from "@game/core-src/games/mecard/sim/battle/hitbox/Disk"
import type { Hitbox } from "@game/core-src/games/mecard/sim/battle/hitbox/Hitbox"
import { Physics, WALL } from "@game/core-src/games/mecard/sim/battle/physics/Physics"
import type { Body, Eye, PhysicsGroup } from "@game/core-src/games/mecard/sim/battle/physics/Physics"

const UP = Vector2.UP
const RIGHT = Vector2.RIGHT

/** An eye at the bottom of an arena of 7 by 7, looking up, all around with no limit by default. */
function eye(sight: Partial<Pick<Eye, "sightRange"|"sightAngle">> = {}): Eye {
    return { ...body(3, 6), sightRange: Infinity, sightAngle: 360, ...sight }
}

/** Does an eye see a body past some others? */
function sees(looking: Eye, target: Body, ...blockers: Body[]): boolean {
    return Physics.scope(() => {
        const targets = Physics.create({ bodies: [target] })
        return Physics.seen(Physics.create({ bodies: blockers }), [looking], targets).length === 1
    })
}

/** Does a point lie inside a polygon: does a line going right from it cross its sides an odd number of times? */
function inside(polygon: readonly Vector2[], { x, y }: Vector2): boolean {
    let odd = false
    polygon.forEach((from, index) => {
        const to = polygon[(index + 1) % polygon.length]
        if((from.y > y) === (to.y > y)) return
        if(x < from.x + (y - from.y) / (to.y - from.y) * (to.x - from.x)) odd = !odd
    })
    return odd
}

describe("Physics.seen", () => {
    test("a disk in the way → the body behind it not seen", () => {
        expect(sees(eye(), body(3, 1))).toBe(true)
        expect(sees(eye(), body(3, 1), body(3, 4, new Disk(0.5)))).toBe(false)
    })

    test("a disk covering half of a body → the body seen", () => {
        expect(sees(eye(), body(3, 1), body(3.55, 4, new Disk(0.5)))).toBe(true)
    })

    test("two disks side by side covering a body together → not seen", () => {
        const left = body(2.87, 4, new Disk(0.15))
        const right = body(3.13, 4, new Disk(0.15))
        expect(sees(eye(), body(3, 1), left)).toBe(true)
        expect(sees(eye(), body(3, 1), right)).toBe(true)
        expect(sees(eye(), body(3, 1), left, right)).toBe(false)
    })

    test("a long box askew in the way → the body behind it not seen", () => {
        const wall = body(3, 3.5, new Box(3, 0.2), new Vector2(1, 1).normalized!)
        expect(sees(eye(), body(3, 1), wall)).toBe(false)
    })

    test("a box behind the body → the body seen", () => {
        expect(sees(eye(), body(3, 3), body(3, 1, new Box(0.5, 3)))).toBe(true)
    })

    test("a body across the edge of the cone → seen, one past it not", () => {
        const narrow = eye({ sightAngle: 20 })
        expect(sees(narrow, body(4.06, 1))).toBe(true)
        expect(sees(narrow, body(4.82, 1))).toBe(false)
    })

    test("a body past the range → not seen, one reaching into it seen", () => {
        const short = eye({ sightRange: 3 })
        expect(sees(short, body(3, 1))).toBe(false)
        expect(sees(short, body(3, 2.5))).toBe(true)
        expect(sees(short, body(3, 2.5, new Box(1, 1)))).toBe(true)
    })

    test("an eye against a blocker → what lies behind it not seen", () => {
        expect(sees(eye(), body(3, 1), body(3, 5.2, new Disk(0.4)))).toBe(false)
    })

    test("a blocker being the target or holding the eye → it hides nothing", () => {
        const target = body(3, 1)
        expect(sees(eye(), target, target, body(3, 6))).toBe(true)
    })
})

describe("Physics.field", () => {
    test("→ what lies behind a blocker left out, what is in sight held", () => {
        const field = Physics.scope(() => {
            const group = Physics.create({ bodies: [body(3, 4, new Disk(0.5))], arena: new Arena(7, 7) })
            return Physics.field(group, eye())
        })
        expect(inside(field, new Vector2(3, 1))).toBe(false)
        expect(inside(field, new Vector2(5, 5))).toBe(true)
        expect(inside(field, new Vector2(1, 2))).toBe(true)
    })
})

/** A body of a shape at a point, facing up. */
function body(x: number, y: number, hitbox: Hitbox = new Disk(0.35), direction: Vector2 = UP): Body {
    return { position: new Vector2(x, y), direction, hitbox }
}

/** A body drawn at random on an arena of 7 by 7: a disk or a box, of any facing. */
function drawn(rng: Rng): Body {
    const between = (low: number, high: number): number => low + rng.int(100_000) / 100_000 * (high - low)
    const facing = new Vector2(between(-1, 1), between(-1, 1)).normalized ?? UP
    const hitbox = rng.int(2) === 0
        ? new Disk(between(0.1, 1)) : new Box(between(0.2, 3), between(0.2, 1.5))
    return body(between(0, 7), between(0, 7), hitbox, facing)
}

/**
 * The number right above another, by one bit: a body overlaps by more than a slack of minus its gap only
 * under that number, so both bounds together tell the engine gives the very bits of the gap.
 */
function above(value: number): number {
    if(value === 0) return Number.MIN_VALUE
    const number = new Float64Array([value])
    new BigInt64Array(number.buffer)[0] += value > 0 ? 1n : -1n
    return number[0]
}

describe("Physics against the shapes in TypeScript", () => {
    test("random pairs → the gap of the engine is the gap of the shapes, to the last bit", () => {
        const rng = new Rng(7)
        for(let round = 0; round < 3000; round++){
            const mover = drawn(rng)
            const other = drawn(rng)
            const gap = mover.hitbox.gap(mover, other.hitbox, other)
            Physics.scope(() => {
                const group = Physics.create({ bodies: [other] })
                expect(Physics.overlap(group, mover.hitbox, mover, -gap, false)).toBeNull()
                expect(Physics.overlap(group, mover.hitbox, mover, -above(gap), false)).toBe(other)
            })
        }
    })

    test("random poses → a wall is crossed when the shape says so", () => {
        const rng = new Rng(8)
        const arena = new Arena(7, 7)
        for(let round = 0; round < 1000; round++){
            const mover = drawn(rng)
            const found = Physics.scope(() => {
                return Physics.overlap(Physics.create({ bodies: [], arena }), mover.hitbox, mover)
            })
            expect(found === WALL).toBe(mover.hitbox.crossesEdges(mover, arena))
        }
    })

    test("random lines → they enter a body where the shape says, to the last bit", () => {
        const rng = new Rng(9)
        for(let round = 0; round < 3000; round++){
            const line = drawn(rng)
            const other = drawn(rng)
            const aimed = other.position.minus(line.position).normalized
            const direction = round % 2 === 0 && aimed ? aimed : line.direction
            const entry = other.hitbox.entry(other, line.position, direction)
            const hit = Physics.scope(() => {
                return Physics.ray(Physics.create({ bodies: [other] }), line.position, direction, 100)
            })
            const met = entry === null ? { distance: 100, body: null } : { distance: entry, body: other }
            expect(hit).toEqual(met)
        }
    })
})

describe("Physics.capsulesTouch", () => {
    const capsule = (x1: number, y1: number, x2: number, y2: number, radius: number) => {
        return { from: new Vector2(x1, y1), to: new Vector2(x2, y2), radius }
    }

    test("segments crossing → touching, whatever their radius", () => {
        expect(Physics.capsulesTouch(capsule(0, 0, 4, 4, 0), capsule(0, 4, 4, 0, 0))).toBe(true)
    })

    test("a point beside a segment → touching within the radii only", () => {
        const way = capsule(0, 0, 4, 0, 0.5)
        expect(Physics.capsulesTouch(way, capsule(2, 0.9, 2, 0.9, 0.5))).toBe(true)
        expect(Physics.capsulesTouch(way, capsule(2, 1.1, 2, 1.1, 0.5))).toBe(false)
    })

    test("segments end to end, apart → not touching", () => {
        expect(Physics.capsulesTouch(capsule(0, 0, 1, 0, 0.2), capsule(2, 0, 3, 0, 0.2))).toBe(false)
    })
})

describe("Physics.bodiesTouching", () => {
    test("an odd number of bodies → those near the capsule, in the order of the group", () => {
        const near = body(2, 1)
        const far = body(2, 5)
        const last = body(4, 0)
        const found = Physics.scope(() => {
            const group = Physics.create({ bodies: [near, far, last] })
            const way = { from: new Vector2(0, 0), to: new Vector2(5, 0), radius: 0.9 }
            return Physics.bodiesTouching(group, way)
        })
        expect(found).toEqual([near, last])
    })
})

describe("Physics.overlapAll", () => {
    test("several bodies → all those overlapped, in the order of the group", () => {
        const first = body(1, 1)
        const far = body(5, 5)
        const last = body(1.5, 1)
        const found = Physics.scope(() => {
            const group = Physics.create({ bodies: [first, far, last] })
            return Physics.overlapAll(group, new Disk(0.35), body(1.2, 1))
        })
        expect(found).toEqual([first, last])
    })
})

describe("Physics.cast", () => {
    const mover = body(0, 5)

    /** Cast the mover up from where it stands, among some bodies. */
    function up(distance: number, ...bodies: readonly Body[]) {
        return Physics.scope(() => {
            return Physics.cast(Physics.create({ bodies }), mover, mover.position, UP, distance)
        })
    }

    test("nothing near → the whole distance", () => {
        expect(up(3)).toEqual({ to: new Vector2(0, 2), distance: 3, blockedAt: null, lastOpen: null })
    })

    test("a body ahead → stops short of it, blocked", () => {
        const hit = up(4, body(0, 2))
        expect(hit.to.y).toBeGreaterThanOrEqual(2.7 - 1e-9)
        expect(hit.to.y).toBeLessThan(2.75)
        expect(hit.blockedAt).not.toBeNull()
    })

    test("a body ahead → the last point passed lies one step before the one refused, farther than the stop", () => {
        const { to, lastOpen, blockedAt } = up(4, body(0, 2))
        expect(lastOpen && blockedAt && lastOpen.y - blockedAt.y).toBeCloseTo(0.05)
        expect(lastOpen?.y).toBeLessThan(to.y)
    })

    test("a body brushed past → goes by", () => {
        expect(up(4, body(0.65, 3)).distance).toBeCloseTo(4)
    })

    test("a body just past the end, out of reach → not blocked", () => {
        expect(up(2, body(0, 1.9)).blockedAt).toBeNull()
    })

    test("a turned box across the way → stops at its face", () => {
        const hit = up(4, body(0, 2, new Box(4, 0.4), RIGHT))
        expect(hit.to.y).toBeGreaterThanOrEqual(2.55 - 1e-9)
        expect(hit.to.y).toBeLessThanOrEqual(2.6 + 1e-9)
    })
})

describe("Physics.scope", () => {
    /** A group of one body, created in a scope already closed. */
    function escaped(): PhysicsGroup<Body> {
        return Physics.scope(() => Physics.create({ bodies: [body(1, 1)] }))
    }

    test("a group outside its scope → refused", () => {
        const group = escaped()
        expect(() => Physics.overlap(group, new Disk(1), body(1, 1))).toThrow()
    })

    test("no scope → no group", () => {
        expect(() => Physics.create({ bodies: [] })).toThrow()
    })

    test("a scope inside another → the outer group lasts", () => {
        const kept = body(1, 1)
        Physics.scope(() => {
            const group = Physics.create({ bodies: [kept] })
            escaped()
            Physics.scope(() => Physics.create({ bodies: [body(5, 5)] }))
            expect(Physics.overlap(group, new Disk(1), body(1, 1))).toBe(kept)
        })
    })

    test("work that fails, many times → its room is freed every time", () => {
        const many = Array.from({ length: 500 }, () => body(1, 1))
        for(let round = 0; round < 500; round++){
            expect(() => Physics.scope(() => {
                Physics.create({ bodies: many })
                throw new Error("failed")
            })).toThrow("failed")
        }
    })
})
