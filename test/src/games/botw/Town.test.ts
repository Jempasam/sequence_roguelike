import { describe, expect, test } from "vitest"
import { LEVEL_RATIO, LEVELS } from "@game/core-src/games/botw/sim/layers"
import { cornersOf, planTown, TOWN_CELL, toSegment } from "@game/core-src/games/botw/sim/town/Town"
import type { Point, TownGround, TownPlan } from "@game/core-src/games/botw/sim/town/Town"
import { houseParts, pushOutOfParts, wallParts } from "@game/core-src/games/botw/sim/town/buildings"
import { HouseObject, TownObject, VillagerObject } from "@game/core-src/games/botw/sim/town/TownObjects"
import { DAY_SECONDS } from "@game/core-src/games/botw/sim/world/TimeOfDay"
import { WorldGenerator } from "@game/core-src/games/botw/sim/world/WorldGenerator"

const flat: TownGround = { natural: () => 10, biome: () => "meadow", structureNear: () => null }

/** The first towns of a generator, looking through the cells of L2 around the origin. */
function townsOf(generator: WorldGenerator, wanted: number): TownPlan[] {
    const towns: TownPlan[] = []
    for(let r = 0; r < 60 && towns.length < wanted; r++){
        for(let x = -r; x <= r; x++){
            for(const y of r === 0 ? [0] : [-r, r]){
                const town = generator.towns.townOf(x, y)
                if(town) towns.push(town)
            }
        }
        for(let y = -r + 1; y < r; y++){
            for(const x of [-r, r]){
                const town = generator.towns.townOf(x, y)
                if(town) towns.push(town)
            }
        }
    }
    return towns
}

describe("planTown", () => {
    test("even ground → houses within the rampart, off the streets, none on another", () => {
        for(let k = 0; k < 20; k++){
            const town = planTown(k, k, -k, flat, 40)!
            expect(town.houses.length).toBeGreaterThan(5)
            for(const house of town.houses){
                for(const corner of cornersOf(house)){
                    expect(Math.hypot(corner.x - town.x, corner.y - town.y)).toBeLessThan(town.radius)
                    for(const [a, b] of town.streets){
                        expect(toSegment(corner, a, b)).toBeGreaterThanOrEqual(2.5)
                    }
                }
                for(const other of town.houses){
                    if(other === house) continue
                    expect(Math.hypot(other.x - house.x, other.y - house.y)).toBeGreaterThan(4)
                }
            }
        }
    })

    test("a town → all of it in its cell, never more houses than asked", () => {
        for(let k = 0; k < 20; k++){
            const town = planTown(k, 3, 5, flat, 12)!
            expect(town.houses.length).toBeLessThanOrEqual(12)
            expect(Math.floor((town.x - town.radius - 40) / TOWN_CELL)).toBe(3)
            expect(Math.floor((town.x + town.radius + 40) / TOWN_CELL)).toBe(3)
        }
    })

    test("a house → its door toward the street it lines", () => {
        const town = planTown(7, 0, 0, flat, 40)!
        for(const house of town.houses){
            const front = {
                x: house.x + Math.sin(house.yaw) * house.depth,
                y: house.y - Math.cos(house.yaw) * house.depth,
            }
            const near = Math.min(...town.streets.map(([a, b]) => toSegment(house, a, b)))
            const frontNear = Math.min(...town.streets.map(([a, b]) => toSegment(front, a, b)))
            expect(frontNear).toBeLessThan(near)
        }
    })
})

describe("town objects", () => {
    const plan = planTown(3, 0, 0, flat, 20)!
    const context = { level: LEVELS[2]!, transfer: () => {}, find: () => undefined }

    test("a town alone with food → more people, never more than its houses hold", () => {
        const town = new TownObject(plan, 10)
        town.food = 1000
        for(let k = 0; k < 10000; k++) town.tick(60)
        expect(town.people).toBeGreaterThan(10)
        expect(town.people).toBeLessThanOrEqual(town.room)
    })

    test("a town alone without food, its people eating more than they grow → fewer people", () => {
        const town = new TownObject(plan, 10)
        town.food = 0
        town.tick(DAY_SECONDS * 5)
        town.food = 0
        town.tick(DAY_SECONDS * 5)
        expect(town.people).toBeLessThanOrEqual(10)
    })

    test("people lost while the houses were away → the fullest houses lose them, the sum kept", () => {
        const houses = plan.houses.slice(0, 4).map((house, k) => new HouseObject(house, k + 1))
        const town = new TownObject(plan, 0)
        town.rollUp(houses)
        const before = town.snapshot()
        town.convertDown(before, { ...before, people: before.people - 3 }, houses)
        town.rollUp(houses)
        expect(town.people).toBe(before.people - 3)
        expect(houses[3]!.people).toBeLessThan(4)
    })

    test("day → a villager walks out to the square; night → back home, unseen", () => {
        let hour = 12
        const villager = new VillagerObject("v", plan.houses[0]!, plan, () => hour, 0)
        for(let k = 0; k < 10000 && Math.hypot(villager.x - plan.x, villager.y - plan.y) > 7; k++){
            villager.tick(0.1, context)
        }
        expect(villager.out).toBe(true)
        expect(Math.hypot(villager.x - plan.x, villager.y - plan.y)).toBeLessThanOrEqual(7)
        hour = 23
        for(let k = 0; k < 10000 && villager.task !== "home"; k++) villager.tick(0.1, context)
        expect(villager.out).toBe(false)
    })
})

describe("buildings", () => {
    /** Walk a body in steps toward a point of a building's space, pushed out of its pieces each step. */
    function walk(parts: ReturnType<typeof houseParts>, yaw: number, from: Point, to: Point): Point {
        const body = { x: 10 + from.x, y: 20 + from.y, z: 0 }
        const local = (p: Point): Point => ({
            x: 10 + p.x * Math.cos(yaw) - p.y * Math.sin(yaw),
            y: 20 + p.x * Math.sin(yaw) + p.y * Math.cos(yaw),
        })
        const start = local(from)
        const goal = local(to)
        body.x = start.x
        body.y = start.y
        for(let k = 0; k <= 200; k++){
            body.x += (goal.x - start.x) / 200
            body.y += (goal.y - start.y) / 200
            pushOutOfParts(parts, 10, 20, 0, yaw, body, 0.35)
        }
        return { x: body.x - goal.x, y: body.y - goal.y }
    }

    test("a body walking through the open door of a house, turned any way → inside it", () => {
        const parts = houseParts(8, 6, 1, 0.3, "inside")
        for(const yaw of [0, 1, -2.5]){
            const missed = walk(parts, yaw, { x: 0, y: -8 }, { x: 0, y: 0 })
            expect(Math.hypot(missed.x, missed.y)).toBeLessThan(0.1)
        }
    })

    test("a body walking at the wall of a house, beside the door → stopped outside", () => {
        const parts = houseParts(8, 6, 1, 0.3, "inside")
        const missed = walk(parts, 0.7, { x: 2.5, y: -8 }, { x: 2.5, y: 0 })
        expect(Math.hypot(missed.x, missed.y)).toBeGreaterThan(2)
    })

    test("a body walking at the rampart → stopped; through its gate → across", () => {
        const plain = wallParts(20, 7, false, "inside")
        expect(Math.abs(walk(plain, 0.4, { x: 10, y: -6 }, { x: 10, y: 6 }).y)).toBeGreaterThan(4)
        const gate = wallParts(20, 7, true, "inside")
        const missed = walk(gate, 0.4, { x: 10, y: -6 }, { x: 10, y: 6 })
        expect(Math.hypot(missed.x, missed.y)).toBeLessThan(0.1)
    })
})

describe("TownSource", () => {
    const generator = new WorldGenerator(1234)
    const source = generator.towns

    test("a town → its houses and rampart all in the chunks of L1, none at L0", () => {
        const towns = townsOf(generator, 2)
        expect(towns.length).toBeGreaterThan(0)
        for(const town of towns){
            const chunk = LEVELS[1]!.size
            const ids = new Set<string>()
            const low = (v: number): number => Math.floor((v - town.radius) / chunk)
            const high = (v: number): number => Math.floor((v + town.radius) / chunk)
            for(let cy = low(town.y); cy <= high(town.y); cy++){
                for(let cx = low(town.x); cx <= high(town.x); cx++){
                    for(const record of source.objectsOf(1, cx, cy)) ids.add(record.id)
                    for(const record of source.objectsOf(0, cx, cy)) expect(record.kind).not.toBe("house")
                }
            }
            for(const piece of [...town.houses, ...town.walls]) expect(ids.has(piece.id)).toBe(true)
        }
    })

    test("a parametric cell → its 16 cells below hold as many towns, whole ones from L3 down", () => {
        for(const [x, y] of [[0, 0], [-1, 2], [3, -2]] as const){
            const parent = source.townsOf(4, x, y)
            let sum = 0
            for(let j = 0; j < LEVEL_RATIO; j++){
                for(let i = 0; i < LEVEL_RATIO; i++){
                    const towns = source.townsOf(3, x * LEVEL_RATIO + i, y * LEVEL_RATIO + j)
                    sum += towns
                    let whole = 0
                    for(let b = 0; b < LEVEL_RATIO * LEVEL_RATIO; b++){
                        const bx = (x * LEVEL_RATIO + i) * LEVEL_RATIO + b % LEVEL_RATIO
                        const by = (y * LEVEL_RATIO + j) * LEVEL_RATIO + Math.floor(b / LEVEL_RATIO)
                        const below = source.townsOf(2, bx, by)
                        expect(Number.isInteger(below)).toBe(true)
                        whole += below
                    }
                    expect(Math.abs(whole - towns)).toBeLessThan(1)
                }
            }
            expect(sum).toBeCloseTo(parent)
        }
    })

    test("generated twice → the same towns and the same ids", () => {
        const again = new WorldGenerator(1234)
        const town = townsOf(generator, 1)[0]!
        const cx = Math.floor(town.x / TOWN_CELL)
        const cy = Math.floor(town.y / TOWN_CELL)
        expect(again.towns.townOf(cx, cy)).toEqual(town)
    })

    test("a town → its ground flat within it, no tree spot in it", () => {
        const town = townsOf(generator, 1)[0]!
        for(const house of town.houses){
            expect(generator.height(house.x, house.y)).toBeCloseTo(town.z)
            expect(generator.inStructure(house.x, house.y)).toBe(true)
        }
    })
})
