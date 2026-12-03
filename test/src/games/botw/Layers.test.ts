import { describe, expect, it } from "vitest"
import type { LayerObject, TickContext } from "@game/core-src/games/botw/sim/layers"
import { LEVELS, LEVEL_RATIO, LayerWorld, WORLD_LEVEL, cellAt, levels } from "@game/core-src/games/botw/sim/layers"

/** A child holding an amount, that ticks nothing. */
class Unit implements LayerObject<number> {
    constructor(public readonly id: string, public readonly parentId: string | undefined, public amount = 1){}
    public tick(){}
    public rollUp(){}
    public snapshot(){ return this.amount }
    public convertDown(){}
    public toRecord(){ return { id: this.id, kind: "unit", fields: { amount: this.amount } } }
}

/** A parent that sums its children and, alone, loses `decay` a second; it logs what it is asked. */
class Pile implements LayerObject<number> {
    public readonly log: string[] = []
    public conversions: [number, number, string[]][] = []
    constructor(public readonly id: string, public total: number, public decay = 0){}
    public readonly parentId = undefined
    public tick(dt: number, context: TickContext){
        this.log.push(`tick ${context.level.index}`)
        this.total -= this.decay * dt
    }
    public rollUp(children: readonly LayerObject[]){
        this.log.push("rollUp")
        this.total = children.reduce((sum, child) => sum + (child as Unit).amount, 0)
    }
    public snapshot(){ return this.total }
    public convertDown(before: number, after: number, children: readonly LayerObject[]){
        this.conversions.push([before, after, children.map(child => child.id)])
    }
    public toRecord(){ return { id: this.id, kind: "pile", fields: { total: this.total } } }
}

/** A world of two levels: children at L0 ticking each second, parents at L1 each two seconds. */
function twoLevels(){
    return new LayerWorld([
        { index: 0, size: 64, step: 1, parametric: false },
        { index: 1, size: 256, step: 2, parametric: false },
    ])
}

describe("layers", () => {
    it("n parametric levels → L0, L1, L2, the n, then the world, indexed in order", () => {
        const list = levels(3)
        expect(list.map(level => level.index)).toEqual([0, 1, 2, 3, 4, 5, 6])
        expect(list.map(level => level.parametric)).toEqual([false, false, false, true, true, true, false])
        expect(list[list.length - 1]!.size).toBe(Infinity)
        expect(WORLD_LEVEL).toBe(LEVELS[LEVELS.length - 1])
    })

    it("a level above L1 → cells of four by four cells of the level below", () => {
        for(let i = 2; i < LEVELS.length - 1; i++){
            expect(LEVELS[i]!.size).toBe(LEVELS[i - 1]!.size * LEVEL_RATIO)
        }
        expect(LEVELS[1]!.size).toBe(LEVELS[0]!.size)
    })

    it("a point anywhere, negative too → its cell holds the cell of the level below holding it", () => {
        for(const [x, y] of [[70, -1], [-5000, -3], [1e6, -1e6], [-0.5, 0]] as const){
            for(let i = 2; i < LEVELS.length - 1; i++){
                const big = cellAt(LEVELS[i]!, x, y)
                const small = cellAt(LEVELS[i - 1]!, x, y)
                expect(Math.floor(small.x / LEVEL_RATIO)).toBe(big.x)
                expect(Math.floor(small.y / LEVEL_RATIO)).toBe(big.y)
            }
        }
    })

    it("a point → the cell of each level holding it, the world level in one cell", () => {
        expect(cellAt(LEVELS[1]!, 70, -1)).toEqual({ x: 1, y: -1 })
        expect(cellAt(WORLD_LEVEL, 1e9, -1e9)).toEqual({ x: 0, y: 0 })
    })

    it("children loaded → the parent rolls up from them before it ticks", () => {
        const world = twoLevels()
        const pile = new Pile("p", 0)
        world.load(1, 0, 0, [pile])
        world.load(0, 0, 0, [new Unit("a", "p", 2), new Unit("b", "p", 3)])
        world.advance(2)
        expect(pile.total).toBe(5)
        expect(pile.log).toEqual(["rollUp", "tick 1"])
    })

    it("no child loaded → the parent ticks alone, without rolling up", () => {
        const world = twoLevels()
        const pile = new Pile("p", 10, 1)
        world.load(1, 0, 0, [pile])
        world.advance(4)
        expect(pile.log).toEqual(["tick 1", "tick 1"])
        expect(pile.total).toBe(6)
    })

    it("children leave then come back → the parent converts them from its snapshot to its state now", () => {
        const world = twoLevels()
        const pile = new Pile("p", 0, 1)
        world.load(1, 0, 0, [pile])
        world.load(0, 0, 0, [new Unit("a", "p", 4), new Unit("b", "p", 4)])
        world.advance(2)
        const frozen = world.unload(0, 0, 0)
        world.advance(4)
        world.load(0, 0, 0, frozen)
        expect(pile.conversions).toEqual([[6, 2, ["a", "b"]]])
    })

    it("children of another cell → untouched by the conversion of the cell coming back", () => {
        const world = twoLevels()
        const pile = new Pile("p", 0)
        world.load(1, 0, 0, [pile])
        world.load(0, 0, 0, [new Unit("a", "p")])
        world.load(0, 1, 0, [new Unit("b", "p")])
        const frozen = world.unload(0, 0, 0)
        world.load(0, 0, 0, frozen)
        expect(pile.conversions.map(conversion => conversion[2])).toEqual([["a"]])
        expect(world.pendingOf("p").size).toBe(0)
    })

    it("children never loaded with a base → converted from the base state", () => {
        const world = twoLevels()
        const pile = new Pile("p", 3)
        world.load(1, 0, 0, [pile])
        world.load(0, 0, 0, [new Unit("a", "p", 10)], new Map([["p", 10]]))
        expect(pile.conversions).toEqual([[10, 3, ["a"]]])
    })

    it("children back before their parent → converted when the parent loads", () => {
        const world = twoLevels()
        const pile = new Pile("p", 3)
        world.load(1, 0, 0, [pile])
        world.load(0, 0, 0, [new Unit("a", "p")])
        const frozenChildren = world.unload(0, 0, 0)
        const frozenParents = world.unload(1, 0, 0)
        world.load(0, 0, 0, frozenChildren)
        expect(pile.conversions).toEqual([])
        world.load(1, 0, 0, frozenParents)
        expect(pile.conversions).toEqual([[3, 3, ["a"]]])
    })

    it("an object moves to a loaded cell → it ticks there", () => {
        const world = twoLevels()
        const pile = new Pile("p", 0)
        pile.tick = (_dt, context) => context.transfer(pile, 1, 0)
        world.load(1, 0, 0, [pile])
        world.load(1, 1, 0, [])
        world.advance(2)
        expect(world.cellOf(pile)).toBe(world.cell(1, 1, 0))
    })

    it("an object moves to a cell not loaded → it leaves the world and the listener keeps it", () => {
        const departed: string[] = []
        const world = new LayerWorld(LEVELS.slice(0, 2), {
            departed: (object, level, x, y) => departed.push(`${object.id} ${level.index}:${x}:${y}`),
        })
        const pile = new Pile("p", 0)
        pile.tick = (_dt, context) => context.transfer(pile, 5, 5)
        world.load(1, 0, 0, [pile])
        world.advance(1)
        expect(departed).toEqual(["p 1:5:5"])
        expect(world.find("p")).toBeUndefined()
    })

    it("a child loaded outside the cell of its parent → refused", () => {
        const world = twoLevels()
        world.load(1, 0, 0, [new Pile("p", 0)])
        expect(() => world.load(0, 4, 0, [new Unit("a", "p")])).toThrow()
        expect(() => world.load(0, 3, 3, [new Unit("b", "p")])).not.toThrow()
    })

    it("a parent loaded around children outside its cell → refused", () => {
        const world = twoLevels()
        world.load(0, 4, 0, [new Unit("a", "p")])
        expect(() => world.load(1, 0, 0, [new Pile("p", 0)])).toThrow()
    })

    it("a child moving out of the cell of its parent → refused, and it stays", () => {
        const world = twoLevels()
        world.load(1, 0, 0, [new Pile("p", 0)])
        const unit = new Unit("a", "p")
        world.load(0, 0, 0, [unit])
        world.load(0, 4, 0, [])
        expect(() => world.transfer(unit, 4, 0)).toThrow()
        expect(world.cellOf(unit)).toBe(world.cell(0, 0, 0))
    })

    it("a parent moves → its loaded children follow into the same sub-cells of its new cell", () => {
        const world = twoLevels()
        const pile = new Pile("p", 0)
        const unit = new Unit("a", "p")
        world.load(1, 0, 0, [pile])
        world.load(0, 1, 2, [unit])
        world.load(1, 1, 0, [])
        world.load(0, 5, 2, [])
        world.transfer(pile, 1, 0)
        expect(world.cellOf(unit)).toBe(world.cell(0, 5, 2))
    })

    it("a parent moves where its children's cells are not loaded → the children leave with it", () => {
        const departed: string[] = []
        const world = new LayerWorld(twoLevels().levels, { departed: object => departed.push(object.id) })
        const pile = new Pile("p", 0)
        world.load(1, 0, 0, [pile])
        world.load(0, 0, 0, [new Unit("a", "p")])
        world.load(1, 1, 0, [])
        world.transfer(pile, 1, 0)
        expect(departed).toEqual(["a"])
        expect(world.find("a")).toBeUndefined()
    })

    it("snapshots given back by a save → the children are converted from them", () => {
        const world = twoLevels()
        const pile = new Pile("p", 5)
        world.load(1, 0, 0, [pile])
        world.load(0, 0, 0, [new Unit("a", "p")])
        world.restorePending("p", new Map([["0:0:0", 9]]))
        expect(pile.conversions).toEqual([[9, 5, ["a"]]])
    })

    it("an object loaded twice → refused", () => {
        const world = twoLevels()
        world.load(0, 0, 0, [new Unit("a", undefined)])
        expect(() => world.load(0, 1, 0, [new Unit("a", undefined)])).toThrow()
    })
})
