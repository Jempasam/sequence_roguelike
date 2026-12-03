import type { LayerObject, ObjectRecord, TickContext } from "../layers/LayerObject"
import { DAY_SECONDS, SUNRISE, SUNSET } from "../world/TimeOfDay"
import { toSegment } from "./Town"
import type { House, Point, TownPlan, WallSegment } from "./Town"
import { HOUSE_PEOPLE } from "./TownSource"

/** How much food a person grows and eats in a day, in meals: a town of good ground grows a little more. */
const GROWN = 1.15
const EATEN = 1

/** How much wood a person gathers in a day, and how much a house or a piece of rampart needs to be mended. */
const GATHERED = 0.2
const MENDING = 2

/** How much a building wears in a day, from 0 (whole) to 1 (a ruin). */
const WEAR = 0.01

/** How many people a well fed town gains, and a starving one loses, a day, for each of its people. */
const GROWTH = 0.02

/** How fast a person walks, in metres a second. */
const WALK = 1.3

/** A share of a day in a second of the world. */
const DAY = 1 / DAY_SECONDS

/** What a town is, as its parent and the save see it. */
export interface TownState {
    readonly people: number
    readonly food: number
    readonly wood: number
}

/**
 * A town, at L2: its people, its food and its wood. Alone, it lives as a whole: its people grow and eat,
 * gather wood and mend its buildings, grow when well fed and dwindle when starving. With its houses loaded,
 * its people are theirs, summed; it keeps only its stores, and mends the buildings that ask.
 */
export class TownObject implements LayerObject<TownState> {

    public people: number
    public food = 0
    public wood = 0

    constructor(
        public readonly plan: TownPlan, people: number,
        public readonly parentId: string | undefined = undefined,
    ){
        this.people = people
    }


    get id(): string { return this.plan.id }

    /** How many people its houses hold at most. */
    get room(): number { return this.plan.houses.length * HOUSE_PEOPLE }

    /** How well it fares, from 0 to 1: its stores of food against what its people eat in a few days. */
    get prosperity(): number {
        return Math.min(1, this.food / Math.max(1, this.people * EATEN * 4))
    }

    public tick(dt: number): void {
        const days = dt * DAY
        this.food = Math.max(0, this.food + this.people * (GROWN - EATEN) * days)
        this.wood += this.people * GATHERED * days
        if(this.food <= 0) this.people = Math.max(0, this.people - this.people * GROWTH * days)
        else if(this.prosperity > 0.5){
            this.people = Math.min(this.room, this.people + this.people * GROWTH * days)
        }
    }

    public rollUp(children: readonly LayerObject[]): void {
        let people = 0
        for(const child of children) if(child instanceof HouseObject) people += child.people
        this.people = people
    }

    public snapshot(): TownState {
        return { people: this.people, food: this.food, wood: this.wood }
    }

    /** People gained or lost while alone go to the houses with the most room, or leave the fullest first. */
    public convertDown(before: TownState, after: TownState, children: readonly LayerObject[]): void {
        const houses = children.filter(child => child instanceof HouseObject)
        let change = Math.round(after.people) - Math.round(before.people)
        while(change !== 0 && houses.length > 0){
            const sorted = [...houses].sort((a, b) => a.people - b.people)
            const house = change > 0 ? sorted[0]! : sorted[sorted.length - 1]!
            if(change > 0 && house.people >= HOUSE_PEOPLE) break
            if(change < 0 && house.people <= 0) break
            house.people += Math.sign(change)
            change -= Math.sign(change)
        }
    }

    /** Take the wood to mend a building, if there is enough. */
    public mend(): boolean {
        if(this.wood < MENDING) return false
        this.wood -= MENDING
        return true
    }

    public toRecord(): ObjectRecord {
        return {
            id: this.id,
            kind: "town",
            fields: { people: this.people, food: this.food, wood: this.wood },
        }
    }
}

/** What a building is, as its town and the save see it. */
export interface BuildingState {
    readonly people: number
    readonly wear: number
}

/**
 * A house, at L1: how many people live in it and how worn it is. It wears, and its town mends it when it has
 * the wood; a house left empty is not mended. Its people at L0 roll up into it.
 */
export class HouseObject implements LayerObject<BuildingState> {

    public wear = 0

    constructor(
        public readonly house: House, public people: number,
        public readonly parentId: string | undefined = undefined,
    ){}


    get id(): string { return this.house.id }

    /** Is it abandoned, a ruin to be drawn? */
    get ruined(): boolean { return this.people === 0 && this.wear > 0.6 }

    public tick(dt: number, context: TickContext): void {
        this.wear = Math.min(1, this.wear + WEAR * dt * DAY)
        const town = this.parentId ? context.find(this.parentId) : undefined
        if(this.people > 0 && this.wear > 0.3 && town instanceof TownObject && town.mend()) this.wear = 0
    }

    public rollUp(children: readonly LayerObject[]): void {
        this.people = children.filter(child => child instanceof VillagerObject && child.present).length
    }

    public snapshot(): BuildingState {
        return { people: this.people, wear: this.wear }
    }

    /** People lost while alone leave: the last ones of the house first. */
    public convertDown(_before: BuildingState, after: BuildingState, children: readonly LayerObject[]): void {
        const villagers = children.filter(child => child instanceof VillagerObject)
        villagers.forEach((villager, k) => { villager.present = k < after.people })
    }

    public toRecord(): ObjectRecord {
        return { id: this.id, kind: "house", fields: { people: this.people, wear: this.wear } }
    }
}

/** A piece of the rampart, at L1: it wears, and its town mends it when it fares well. */
export class WallObject implements LayerObject<number> {

    public wear = 0

    constructor(public readonly wall: WallSegment, public readonly parentId: string | undefined = undefined){}


    get id(): string { return this.wall.id }

    public tick(dt: number, context: TickContext): void {
        this.wear = Math.min(1, this.wear + WEAR * dt * DAY)
        const town = this.parentId ? context.find(this.parentId) : undefined
        const mended = town instanceof TownObject && town.prosperity > 0.5
        if(this.wear > 0.3 && mended && town.mend()) this.wear = 0
    }

    public rollUp(): void {}

    public snapshot(): number { return this.wear }

    public convertDown(): void {}

    public toRecord(): ObjectRecord {
        return { id: this.id, kind: "wall", fields: { wear: this.wear } }
    }
}

/** Where a person goes. */
export type VillagerTask = "home" | "out" | "back"

/**
 * A person of a town, at L0: by day they walk from their door to the street, along it to the square, and
 * back; by night they stay home, unseen.
 */
export class VillagerObject implements LayerObject<boolean> {

    public x: number
    public y: number
    public yaw = 0
    public task: VillagerTask = "home"
    public present = true

    /**
     * @param hour - The hour of the day now, from 0 to 24.
     * @param late - How long after sunrise they go out, and before sunset they come back, in hours.
     */
    constructor(
        public readonly id: string, public readonly house: House, private readonly town: TownPlan,
        private readonly hour: () => number, private readonly late: number,
        public readonly parentId: string | undefined = undefined,
    ){
        this.x = house.x
        this.y = house.y
    }


    /** Is it out, to be drawn? */
    get out(): boolean { return this.present && this.task !== "home" }

    /** The points of their way, from their door to their spot of the square. */
    get route(): readonly Point[] {
        const house = this.house
        const door = {
            x: house.x + Math.sin(house.yaw) * (house.depth / 2 + 1),
            y: house.y - Math.cos(house.yaw) * (house.depth / 2 + 1),
        }
        const [a, b] = this.town.streets.reduce((best, street) => {
            return toSegment(door, street[0], street[1]) < toSegment(door, best[0], best[1]) ? street : best
        })
        const dx = b.x - a.x
        const dy = b.y - a.y
        const t = Math.max(0, Math.min(1, ((door.x - a.x) * dx + (door.y - a.y) * dy) / (dx * dx + dy * dy)))
        const spot = this.late * 7
        const square = { x: this.town.x + Math.cos(spot) * 6, y: this.town.y + Math.sin(spot) * 6 }
        return [door, { x: a.x + t * dx, y: a.y + t * dy }, square]
    }

    public tick(dt: number): void {
        const hour = this.hour()
        const day = hour > SUNRISE + this.late && hour < SUNSET - this.late
        if(this.task === "home" && day) this.#leave()
        if(this.task === "out" && !day) this.task = "back"
        if(this.task === "home") return
        const route = this.route
        const goal = route[this.#leg]!
        const dx = goal.x - this.x
        const dy = goal.y - this.y
        const distance = Math.hypot(dx, dy)
        const step = WALK * dt
        if(distance > step){
            this.x += dx / distance * step
            this.y += dy / distance * step
            this.yaw = Math.atan2(dx, -dy)
            return
        }
        this.x = goal.x
        this.y = goal.y
        if(this.task === "out") this.#leg = Math.min(route.length - 1, this.#leg + 1)
        else if(this.#leg > 0) this.#leg--
        else this.#arrive()
    }

    public rollUp(): void {}

    public snapshot(): boolean { return this.present }

    public convertDown(): void {}

    public toRecord(): ObjectRecord {
        return {
            id: this.id,
            kind: "villager",
            fields: { house: this.house.id, x: this.x, y: this.y, task: this.task, present: this.present },
        }
    }


    #leave(): void {
        const door = this.route[0]!
        this.x = door.x
        this.y = door.y
        this.task = "out"
        this.#leg = 1
    }

    #arrive(): void {
        this.x = this.house.x
        this.y = this.house.y
        this.task = "home"
    }

    /** The point of the route they walk toward. */
    #leg = 0
}
