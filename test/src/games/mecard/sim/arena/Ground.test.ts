import { describe, expect, test } from "vitest"
import { Ground } from "@game/core-src/games/mecard/sim/arena/Ground"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { ALL_ARENAS } from "@game/core-src/games/mecard/sim/catalog/arenas"
import { CONVEYOR, EXPLOSIVE_BARREL, HOLE } from "@game/core-src/games/mecard/sim/catalog/hazards"

const RADIUS = 0.35

/** A ground of the plain square of nine meters. */
function square(seed = 1): Ground {
    return new Ground(9, 9, null, new Rng(seed))
}

/** Expect no two discs to overlap. */
function expectApart(stood: { at: Vector2, radius: number }[]): void {
    for(const [index, one] of stood.entries()) for(const other of stood.slice(index + 1)){
        expect(one.at.distance(other.at)).toBeGreaterThanOrEqual(one.radius + other.radius - 1e-9)
    }
}

describe("the party on a ground", () => {
    test("a party of four on the square → on the floor, apart, in its bottom half", () => {
        for(let seed = 1; seed <= 10; seed++){
            const spots = square(seed).party(4)
            expect(spots).toHaveLength(4)
            for(const { x, y } of spots){
                expect(x).toBeGreaterThanOrEqual(RADIUS)
                expect(x).toBeLessThanOrEqual(9 - RADIUS)
                expect(y).toBeGreaterThan(4.5)
                expect(y).toBeLessThanOrEqual(9 - RADIUS)
            }
            expectApart(spots.map(at => ({ at, radius: RADIUS })))
        }
    })

    test("the same seed → the same spots", () => {
        expect(square(7).party(4).map(String)).toEqual(square(7).party(4).map(String))
    })

    test("seeds apart → not always the same spots", () => {
        const drawn = new Set(
            Array.from({ length: 12 }, (_, seed) => square(seed + 1).party(3).map(String).join()),
        )
        expect(drawn.size).toBeGreaterThan(1)
    })
})

describe("the monsters on a ground", () => {
    test("twelve monsters on the square → in its top rows, apart", () => {
        for(let seed = 1; seed <= 10; seed++){
            const ground = square(seed)
            const stood = Array.from({ length: 12 }, (_, index) => {
                return { at: ground.monster(RADIUS, index % 2 ? "front" : "back", (index % 6) / 5), radius: RADIUS }
            })
            for(const { at } of stood) expect(at.y + RADIUS).toBeLessThanOrEqual(3.5)
            expectApart(stood)
        }
    })

    test("a monster behind and a monster in front → the one in front stands further south", () => {
        let ahead = 0
        for(let seed = 1; seed <= 10; seed++){
            const ground = square(seed)
            const back = ground.monster(RADIUS, "back", 0.2)
            const front = ground.monster(RADIUS, "front", 0.8)
            if(front.y > back.y) ahead++
        }
        expect(ahead).toBeGreaterThanOrEqual(9)
    })

    test("a side wished → the monster stands on that side", () => {
        const left = square().monster(RADIUS, "middle", 0)
        const right = square().monster(RADIUS, "middle", 1)
        expect(left.x).toBeLessThan(3)
        expect(right.x).toBeGreaterThan(6)
    })

    test("a spot kept → no monster stands on it", () => {
        const ground = square()
        const kept = new Vector2(4.5, 1)
        ground.keep(kept, 0.5)
        for(let index = 0; index < 8; index++){
            expect(ground.monster(RADIUS, "back", 0.5).distance(kept)).toBeGreaterThanOrEqual(0.5 + RADIUS)
        }
    })
})

describe("the hazards on a ground", () => {
    test("a hazard in the middle → every body of it on the floor, off the units", () => {
        for(const type of [HOLE, CONVEYOR, EXPLOSIVE_BARREL]){
            const ground = square()
            const party = ground.party(4)
            const at = ground.hazard(type, 0.5, 0.5)
            for(const body of type.bodies){
                const spot = at.plus(Vector2.relative(type.direction, body.forward ?? 0, body.side ?? 0))
                expect(spot.x).toBeGreaterThan(0)
                expect(spot.x).toBeLessThan(9)
                for(const each of party) expect(spot.distance(each)).toBeGreaterThan(RADIUS)
            }
        }
    })
})

describe("the arenas of the catalog", () => {
    const arenas = ALL_ARENAS.map((arena, index) => ({ index, arena }))

    test.each(arenas)("arena $index → monsters, party and hazards stand on its floor", ({ arena }) => {
        const { shape } = arena
        expect(arena.look).toBeDefined()
        const monsters = shape.width * shape.height < 50 ? 6 : 12
        for(let seed = 1; seed <= 6; seed++){
            const ground = new Ground(shape.width, shape.height, shape, new Rng(seed))
            const party = ground.party(4)
            for(const at of party) expect(shape.holds(at, RADIUS), `party ${at}`).toBe(true)
            const stood = Array.from({ length: monsters }, (_, index) => {
                const radius = index === 0 ? 2 * RADIUS : RADIUS
                return { at: ground.monster(radius, index % 2 ? "front" : "back", (index % 5) / 4), radius }
            })
            for(const { at, radius } of stood){
                expect(shape.holds(at, radius), `${at}`).toBe(true)
                expect(at.y).toBeLessThanOrEqual(shape.height / 2)
            }
            expectApart(stood)
            for(const type of [HOLE, EXPLOSIVE_BARREL]){
                const at = ground.hazard(type, 0.5, 0.5)
                expect(shape.floorAt(at), `${type.id} ${at}`).toBe(true)
            }
        }
    })
})
