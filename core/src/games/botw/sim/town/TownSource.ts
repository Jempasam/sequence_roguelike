import { hashCell } from "../../../../engine/math"
import type { Level } from "../layers/Level"
import { LEVEL_RATIO, LEVELS } from "../layers/Level"
import type { ObjectRecord } from "../layers/LayerObject"
import type { MapSource } from "../layers/MapSource"
import { gridSamples } from "../layers/SurfaceEngine"
import type { SurfaceEngine } from "../layers/SurfaceEngine"
import { habitability, planTown, TOWN_CELL, TOWN_MEAN_HOUSES } from "./Town"
import type { House, TownGround, TownPlan, WallSegment } from "./Town"

/** How likely a cell of L2 all of ground a town likes is to hold one. */
export const TOWN_CHANCE = 0.08

/** The most people a house holds. */
export const HOUSE_PEOPLE = 4

/**
 * How many points along a side a cell is weighed at; a cell of L2 at its middle only: the horizon reads the
 * towns of thousands of them.
 */
const SHARE_SAMPLES = 2

/** How many splits and plans are kept once made, the oldest let go first. */
const CACHE = 4096

/**
 * The towns of the world at every level, as they are made before the player changes them: from the top
 * down, each level from the seed, the surface and what its ancestors declare to it.
 *
 * @remarks
 * - Parametric levels: how many towns a cell holds, and the houses they hold on average, split between its
 * 4×4 cells below in proportion to how much their ground suits a town. A cell of L3 deals out whole towns.
 * - L2: the town of the cell, if it is dealt one and its ground allows it: its plan, laid out there.
 * - L1: the houses and the pieces of the rampart whose middle is in the chunk: seen from afar, they are of
 * L1 at least, so what is drawn far away never needs L0.
 * - L0: what a house holds: its door, its people.
 * - The world: nothing.
 */
export class TownSource implements MapSource, SurfaceEngine {

    constructor(
        private readonly seed: number,
        private readonly ground: TownGround,
        private readonly levels: readonly Level[] = LEVELS,
    ){
        if(levels.length < 4 || levels[2]!.size !== TOWN_CELL){
            throw new Error(`A town needs the levels L0, L1, L2 of ${TOWN_CELL} m and the world.`)
        }
    }


    public objectsOf(level: number | Level, x: number, y: number): readonly ObjectRecord[] {
        const at = typeof level === "number" ? this.levels[level] : level
        if(!at) throw new Error(`No level ${level}: the world has ${this.levels.length}.`)
        if(at.index === this.levels.length - 1) return []
        if(at.index === 0) return this.#contents(x, y)
        if(at.index === 1) return this.#buildings(x, y)
        const town = at.index === 2 ? this.townOf(x, y) : null
        if(at.index === 2) return town ? [townRecord(town)] : []
        const towns = this.townsOf(at.index, x, y)
        return [{
            id: `settlement:${at.index}:${x}:${y}`,
            kind: "settlement",
            fields: { towns, houses: towns * TOWN_MEAN_HOUSES },
        }]
    }

    /** The town of a cell of L2, if it holds one: its plan, made once. */
    public townOf(x: number, y: number): TownPlan | null {
        const key = x * 1048576 + y
        let town = this.#towns.get(key)
        if(town === undefined){
            town = null
            if(this.townsOf(2, x, y) >= 1){
                const houses = Math.round(TOWN_MEAN_HOUSES * (0.6 + 0.8 * hashCell(this.seed + 79, x, y, 0)))
                town = planTown(this.seed, x, y, this.ground, houses)
            }
            remember(this.#towns, key, town)
        }
        return town
    }

    /** The town whose ground may reach a point, if any. */
    public townNear(x: number, y: number): TownPlan | null {
        return this.townOf(Math.floor(x / TOWN_CELL), Math.floor(y / TOWN_CELL))
    }

    /** The houses and pieces of rampart whose middle is in a chunk. */
    public buildingsOf(cx: number, cy: number): { houses: House[], walls: WallSegment[] } {
        const size = this.levels[1]!.size
        const town = this.townNear((cx + 0.5) * size, (cy + 0.5) * size)
        const within = (x: number, y: number): boolean => {
            return Math.floor(x / size) === cx && Math.floor(y / size) === cy
        }
        return {
            houses: town?.houses.filter(house => within(house.x, house.y)) ?? [],
            walls: town?.walls.filter(wall => within((wall.x0 + wall.x1) / 2, (wall.y0 + wall.y1) / 2)) ?? [],
        }
    }

    /** How many people a house holds before anything happens to it. */
    public peopleOf(house: House): number {
        const roll = hashCell(this.seed + 83, Math.round(house.x), Math.round(house.y), 0)
        return 1 + Math.floor(roll * HOUSE_PEOPLE)
    }

    /** How many towns a cell declares, from L2 to the one below the world: whole ones from L2 to L3. */
    public townsOf(level: number, x: number, y: number): number {
        if(level === this.#top) return this.#weightsOf(level, x, y).reduce((sum, w) => sum + w, 0)
        const px = Math.floor(x / LEVEL_RATIO)
        const py = Math.floor(y / LEVEL_RATIO)
        return this.#split(level + 1, px, py)[(y - py * LEVEL_RATIO) * LEVEL_RATIO + (x - px * LEVEL_RATIO)]!
    }


    /** The highest level below the world, which weighs its own number of towns. */
    get #top(): number { return this.levels.length - 2 }

    #buildings(cx: number, cy: number): ObjectRecord[] {
        const { houses, walls } = this.buildingsOf(cx, cy)
        return [
            ...houses.map(house => houseRecord(house, this.peopleOf(house))),
            ...walls.map(wallRecord),
        ]
    }

    #contents(cx: number, cy: number): ObjectRecord[] {
        const records: ObjectRecord[] = []
        for(const house of this.buildingsOf(cx, cy).houses){
            const open = hashCell(this.seed + 89, Math.round(house.x), Math.round(house.y), 0) < 0.5
            records.push({ id: `${house.id}:door`, kind: "door", fields: { house: house.id, open } })
            for(let k = 0; k < this.peopleOf(house); k++){
                records.push({
                    id: `${house.id}:villager:${k}`,
                    kind: "villager",
                    fields: { house: house.id, x: house.x, y: house.y, task: "home" },
                })
            }
        }
        return records
    }

    /** The towns of a cell split between its 4×4 cells below, row by row from north-west. */
    #split(level: number, x: number, y: number): readonly number[] {
        const key = `${level}:${x}:${y}`
        let shares = this.#splits.get(key)
        if(!shares){
            const weights = this.#weightsOf(level, x, y)
            const sum = weights.reduce((total, weight) => total + weight, 0)
            const total = level === this.#top ? sum : this.townsOf(level, x, y)
            shares = level === 3
                ? this.#deal(total, weights, level, x, y)
                : weights.map(w => sum > 0 ? total * w / sum : 0)
            remember(this.#splits, key, shares)
        }
        return shares
    }

    /**
     * Whole towns dealt between cells: the share rounded up or down by a hash, so the mean is kept, then
     * each town to a cell drawn in proportion to its weight, never twice the same.
     */
    #deal(total: number, weights: readonly number[], level: number, x: number, y: number): number[] {
        const dealt = weights.map(() => 0)
        const left = [...weights]
        let towns = Math.floor(total + hashCell(this.seed + 97, x, y, level))
        for(let k = 0; towns > 0; k++){
            const sum = left.reduce((a, b) => a + b, 0)
            if(sum <= 0) break
            let roll = hashCell(this.seed + 101, x, y, level * 64 + k) * sum
            const pick = left.findIndex(weight => (roll -= weight) < 0)
            const chosen = pick < 0 ? left.findIndex(weight => weight > 0) : pick
            dealt[chosen] = 1
            left[chosen] = 0
            towns--
        }
        return dealt
    }

    /** How many towns the ground of each of the 4×4 cells below a cell would hold. */
    #weightsOf(level: number, x: number, y: number): number[] {
        const below = this.levels[level - 1]!
        const weights: number[] = []
        for(let j = 0; j < LEVEL_RATIO; j++){
            for(let i = 0; i < LEVEL_RATIO; i++){
                const bx = x * LEVEL_RATIO + i
                const by = y * LEVEL_RATIO + j
                const count = level === 3 ? 1 : SHARE_SAMPLES
                const samples = gridSamples(bx * below.size, by * below.size, below.size, count)
                const suits = samples.reduce((sum, at) => sum + habitability(this.ground, at.x, at.y), 0)
                weights.push(suits / samples.length * TOWN_CHANCE * (below.size / TOWN_CELL) ** 2)
            }
        }
        return weights
    }


    readonly #splits = new Map<string, readonly number[]>()
    readonly #towns = new Map<number, TownPlan | null>()
}

function remember<K, T>(cache: Map<K, T>, key: K, value: T): void {
    if(cache.size >= CACHE) cache.delete(cache.keys().next().value!)
    cache.set(key, value)
}

function townRecord(town: TownPlan): ObjectRecord {
    return {
        id: town.id,
        kind: "town",
        fields: { x: town.x, y: town.y, z: town.z, radius: town.radius, houses: town.houses.length },
    }
}

function houseRecord(house: House, people: number): ObjectRecord {
    return {
        id: house.id,
        kind: "house",
        fields: {
            x: house.x,
            y: house.y,
            z: house.z,
            yaw: house.yaw,
            width: house.width,
            depth: house.depth,
            floors: house.floors,
            variant: house.variant,
            people,
            wear: 0,
        },
    }
}

function wallRecord(wall: WallSegment): ObjectRecord {
    return {
        id: wall.id,
        kind: "wall",
        fields: {
            x0: wall.x0,
            y0: wall.y0,
            x1: wall.x1,
            y1: wall.y1,
            z: wall.z,
            height: wall.height,
            gate: wall.gate,
            wear: 0,
        },
    }
}
