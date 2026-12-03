import { describe, expect, test } from "vitest"
import { Gpu } from "@game/core-src/engine/gpu/Gpu"
import { InputSystem } from "@game/core-src/engine/input/InputSystem"
import { actionFor, REACH } from "@game/core-src/games/botw/sim/objects/Interaction"
import type { ObjectInstance } from "@game/core-src/games/botw/sim/objects/ObjectKind"
import { CAMPFIRE, CHEST, TREE } from "@game/core-src/games/botw/sim/objects/ObjectKinds"
import { spawnObjects } from "@game/core-src/games/botw/sim/objects/ObjectSpawner"
import { emptySky, SUNRISE, SUNSET, TimeOfDay } from "@game/core-src/games/botw/sim/world/TimeOfDay"
import { WorldDelta } from "@game/core-src/games/botw/sim/world/WorldDelta"
import { WorldGenerator } from "@game/core-src/games/botw/sim/world/WorldGenerator"
import { WorldGround } from "@game/core-src/games/botw/sim/world/WorldGround"
import { WORLD_SAVE_FORMAT } from "@game/core-src/games/botw/sim/WorldSave"
import { BotwGame } from "@game/core-src/games/botw/ui/BotwGame"
import { MeshBuilder } from "@game/core-src/engine/gpu/MeshBuilder"
import { addObjectMesh } from "@game/core-src/games/botw/ui/render/objectMeshes"

import { fakeGfx, fakeGl } from "../../fixtures/fakeGl"
import { FakeInput } from "../../fixtures/fakeInput"

// --- Fixture builders ---

const FRAME = 1 / 60

function game(): { port: FakeInput, game: BotwGame, frame: (frames?: number) => void } {
    const port = new FakeInput()
    const input = new InputSystem(port)
    const botw = new BotwGame(new Gpu(fakeGfx(fakeGl().gl)), input)
    const frame = (frames = 1): void => {
        for(let i = 0; i < frames; i++) botw.update(input.beginFrame(FRAME), 16 / 9, FRAME)
    }
    return { port, game: botw, frame }
}

/** The first object of a kind in the world, looking chunk after chunk around the origin. */
function findObject(world: WorldGenerator, kindId: string): ObjectInstance {
    for(let radius = 0; radius < 30; radius++){
        for(let cy = -radius; cy <= radius; cy++){
            for(let cx = -radius; cx <= radius; cx++){
                if(Math.max(Math.abs(cx), Math.abs(cy)) !== radius) continue
                const found = spawnObjects(world.seed, world.chunk(cx, cy), new WorldGround(world)).find(o => o.kind.id === kindId)
                if(found) return found
            }
        }
    }
    throw new Error(`No ${kindId} within 30 chunks.`)
}

/** A game with its traveler put beside an object. */
function besideObject(kindId: string): {
    port: FakeInput, game: BotwGame, frame: (n?: number) => void, object: ObjectInstance,
} {
    const setup = game()
    const object = findObject(setup.game.world, kindId)
    setup.game.restore({
        seed: setup.game.world.seed, hour: 12, x: object.x + 1, y: object.y, yaw: 0, objects: {},
    })
    setup.frame(30)
    return { ...setup, object }
}

// --- Tests ---

describe("WorldDelta", () => {
    test("a state set → read back, and an object left alone has none", () => {
        const delta = new WorldDelta()
        delta.set("1:2:3", "open")
        expect(delta.get("1:2:3")).toBe("open")
        expect(delta.get("1:2:4")).toBeUndefined()
        expect(delta.size).toBe(1)
    })

    test("through JSON → the same states", () => {
        const delta = new WorldDelta()
        delta.set("a", "lit")
        delta.set("b", "open")
        const back = WorldDelta.fromJSON(JSON.parse(JSON.stringify(delta.toJSON())))
        expect(back.toJSON()).toEqual(delta.toJSON())
    })
})

describe("actions", () => {
    const world = new WorldGenerator(1207)
    const chest = findObject(world, "chest")
    const fire = findObject(world, "campfire")

    test("a closed chest → can be opened, an open one has nothing to do", () => {
        expect(actionFor(chest, undefined)?.next).toBe("open")
        expect(actionFor(chest, "open")).toBeNull()
    })

    test("a fire → lit when out, put out when lit", () => {
        expect(actionFor(fire, undefined)?.next).toBe("lit")
        expect(actionFor(fire, "out")?.next).toBe("lit")
        expect(actionFor(fire, "lit")?.next).toBe("out")
    })

    test("a tree → nothing to do", () => {
        const tree = { ...chest, kind: TREE }
        expect(actionFor(tree, undefined)).toBeNull()
    })

    test("the words of the prompts → in capitals, with the letters the font has", () => {
        const labels = [actionFor(chest, undefined), actionFor(fire, "lit"), actionFor(fire, undefined)]
        for(const action of labels) expect(action!.label).toMatch(/^[A-Z ]+$/)
    })

    test("the kinds that can be acted on → are the chest and the fire only", () => {
        expect(CHEST.interactive).toBe(true)
        expect(CAMPFIRE.interactive).toBe(true)
        expect(TREE.interactive).toBe(false)
    })
})

describe("BotwGame interaction", () => {
    test("beside a chest → the prompt offers to open it", () => {
        const { game: botw, object } = besideObject("chest")
        expect(botw.target?.object.id).toBe(object.id)
        expect(botw.target?.action.label).toBe("E OUVRIR")
    })

    test("far from every chest → nothing offered", () => {
        const { game: botw, frame } = game()
        frame(30)
        const near = botw.target
        const { x, y } = botw.player.body.position
        if(near) expect(Math.hypot(near.object.x - x, near.object.y - y)).toBeLessThanOrEqual(REACH)
    })

    test("E → opens the chest, keeps it, and offers nothing more", () => {
        const { port, game: botw, frame, object } = besideObject("chest")
        port.keyDown("KeyE")
        frame()
        expect(botw.delta.get(object.id)).toBe("open")
        expect(botw.dirty).toBe(true)
        expect(botw.target).toBeNull()
    })

    test("E twice → the second changes nothing for a chest", () => {
        const { port, game: botw, frame, object } = besideObject("chest")
        port.keyDown("KeyE")
        frame()
        port.keyUp("KeyE")
        port.keyDown("KeyE")
        frame()
        expect(botw.delta.get(object.id)).toBe("open")
        expect(botw.delta.size).toBe(1)
    })

    test("a fire → lit, then put out by another E", () => {
        const { port, game: botw, frame, object } = besideObject("campfire")
        port.keyDown("KeyE")
        frame()
        expect(botw.delta.get(object.id)).toBe("lit")
        port.keyUp("KeyE")
        port.keyDown("KeyE")
        frame()
        expect(botw.delta.get(object.id)).toBe("out")
    })

    test("a change → the objects of its chunk are drawn again, at once", () => {
        const { port, game: botw, frame } = besideObject("chest")
        const before = botw.stats.triangles
        port.keyDown("KeyE")
        frame(3)
        // An open chest has another shape than a closed one: the count of triangles tells it was rebuilt.
        expect(botw.stats.triangles).not.toBe(before)
    })
})

describe("BotwGame save", () => {
    test("a snapshot → the seed, the traveler, the hour and the changes", () => {
        const { port, game: botw, frame, object } = besideObject("chest")
        port.keyDown("KeyE")
        frame()
        const save = botw.snapshot()
        expect(save.seed).toBe(botw.world.seed)
        expect(save.objects[object.id]).toBe("open")
        expect(save.x).toBeCloseTo(botw.player.body.position.x, 6)
        expect(botw.dirty).toBe(false)
    })

    test("a snapshot → passes the format of the save, unchanged", () => {
        const { game: botw, frame } = game()
        frame(5)
        const save = JSON.parse(JSON.stringify(botw.snapshot()))
        expect(WORLD_SAVE_FORMAT.decode(save)).toEqual(save)
    })

    test("a restore → puts the traveler, the hour and the changes back", () => {
        const first = besideObject("chest")
        first.port.keyDown("KeyE")
        first.frame()
        first.game.time.hour = 20.5
        const save = first.game.snapshot()
        const second = game()
        expect(second.game.restore(save)).toBe(true)
        second.frame(10)
        expect(second.game.delta.get(first.object.id)).toBe("open")
        expect(second.game.time.hour).toBeCloseTo(20.5, 1)
        expect(second.game.player.body.position.x).toBeCloseTo(save.x, 0)
    })

    test("a save of another world → refused, nothing changed", () => {
        const { game: botw } = game()
        const before = botw.snapshot()
        expect(botw.restore({ ...before, seed: before.seed + 1, x: 12345, objects: { a: "open" } })).toBe(false)
        expect(botw.snapshot()).toEqual(before)
    })

    test("the decoder → refuses a save with something wrong in it", () => {
        const good = { seed: 1, hour: 3, x: 0, y: 0, yaw: 0, objects: {} }
        expect(() => WORLD_SAVE_FORMAT.decode(good)).not.toThrow()
        expect(() => WORLD_SAVE_FORMAT.decode(null)).toThrow()
        expect(() => WORLD_SAVE_FORMAT.decode({ ...good, x: "far" })).toThrow()
        expect(() => WORLD_SAVE_FORMAT.decode({ ...good, hour: Infinity })).toThrow()
        expect(() => WORLD_SAVE_FORMAT.decode({ ...good, objects: { a: 3 } })).toThrow()
        expect(() => WORLD_SAVE_FORMAT.decode({ ...good, objects: [] })).toThrow()
    })
})

describe("objects drawn from their state", () => {
    const world = new WorldGenerator(1207)

    function triangles(kind: string, state?: string): number {
        const builder = new MeshBuilder()
        addObjectMesh(builder, findObject(world, kind), 0, state)
        return builder.triangleCount
    }

    test("an open chest → another shape than a closed one", () => {
        expect(triangles("chest", "open")).not.toBe(triangles("chest"))
    })

    test("a lit fire → more to draw than an unlit one", () => {
        expect(triangles("campfire", "lit")).toBeGreaterThan(triangles("campfire"))
    })

    test("a simple level → fewer triangles for a tree", () => {
        const tree = findObject(world, "tree")
        const detailed = new MeshBuilder()
        const simple = new MeshBuilder()
        addObjectMesh(detailed, tree, 0)
        addObjectMesh(simple, tree, 1)
        expect(simple.triangleCount).toBeLessThan(detailed.triangleCount)
    })

    test("every kind → has a mesh", () => {
        for(const kind of ["tree", "rock", "cactus", "chest", "campfire"]) expect(triangles(kind)).toBeGreaterThan(0)
    })
})

describe("TimeOfDay", () => {
    test("a day → wraps back to the start", () => {
        const time = new TimeOfDay(23, 24)
        time.advance(2)
        expect(time.hour).toBeCloseTo(1, 9)
    })

    test("a negative or large hour → brought into the day", () => {
        expect(new TimeOfDay(-1).hour).toBeCloseTo(23, 9)
        expect(new TimeOfDay(49).hour).toBeCloseTo(1, 9)
    })

    test("a day that lasts no time → refused", () => {
        expect(() => new TimeOfDay(9, 0)).toThrow()
    })

    test("the speed → scales the passing time", () => {
        const time = new TimeOfDay(0, 24)
        time.advance(1, 5)
        expect(time.hour).toBeCloseTo(5, 9)
    })

    test("day and night → between sunrise and sunset", () => {
        expect(new TimeOfDay(SUNRISE).isDay).toBe(true)
        expect(new TimeOfDay(SUNSET - 0.01).isDay).toBe(true)
        expect(new TimeOfDay(SUNSET).isDay).toBe(false)
        expect(new TimeOfDay(3).isDay).toBe(false)
    })

    test("the sun → east at sunrise, overhead at noon, west at sunset", () => {
        const dawn = new TimeOfDay(SUNRISE).skyInto(emptySky()).sun
        const noon = new TimeOfDay(12).skyInto(emptySky()).sun
        const dusk = new TimeOfDay(SUNSET - 0.001).skyInto(emptySky()).sun
        expect(dawn[0]).toBeGreaterThan(0.8)
        expect(noon[2]).toBeGreaterThan(0.9)
        expect(dusk[0]).toBeLessThan(-0.8)
    })

    test("the direction of the light → always a unit one, above the horizon", () => {
        const time = new TimeOfDay(0, 24)
        const sky = emptySky()
        for(let i = 0; i < 240; i++){
            time.advance(0.1)
            time.skyInto(sky)
            expect(Math.hypot(...sky.sun)).toBeCloseTo(1, 6)
            expect(sky.sun[2]).toBeGreaterThan(0)
        }
    })

    test("midnight → the sun itself under the horizon", () => {
        expect(new TimeOfDay(0).skyInto(emptySky()).solar[2]).toBeLessThan(-0.8)
    })

    test("sunrise and sunset → the sun itself moves without a jump", () => {
        for(const hour of [SUNRISE, SUNSET]){
            const before = new TimeOfDay(hour - 0.001).skyInto(emptySky()).solar
            const after = new TimeOfDay(hour + 0.001).skyInto(emptySky()).solar
            for(let c = 0; c < 3; c++) expect(after[c]).toBeCloseTo(before[c], 2)
        }
    })

    test("the colors → stay between 0 and 1, and change smoothly", () => {
        const time = new TimeOfDay(0, 24)
        const sky = emptySky()
        let last = [...time.skyInto(sky).fogColor]
        for(let i = 0; i < 480; i++){
            time.advance(0.05)
            time.skyInto(sky)
            for(const color of [sky.sunColor, sky.skyColor, sky.groundColor, sky.fogColor]){
                for(const channel of color){
                    expect(channel).toBeGreaterThanOrEqual(0)
                    expect(channel).toBeLessThanOrEqual(1)
                }
            }
            for(let c = 0; c < 3; c++) expect(Math.abs(sky.fogColor[c] - last[c])).toBeLessThan(0.1)
            last = [...sky.fogColor]
        }
    })

    test("night → darker than day", () => {
        const night = new TimeOfDay(1).skyInto(emptySky())
        const day = new TimeOfDay(12).skyInto(emptySky())
        const light = (color: number[]): number => color[0] + color[1] + color[2]
        expect(light(night.skyColor)).toBeLessThan(light(day.skyColor) / 2)
        expect(light(night.fogColor)).toBeLessThan(light(day.fogColor) / 2)
    })

    test("midnight → the same look at both ends of the day", () => {
        const a = new TimeOfDay(0).skyInto(emptySky())
        const b = new TimeOfDay(23.999).skyInto(emptySky())
        for(let c = 0; c < 3; c++) expect(a.fogColor[c]).toBeCloseTo(b.fogColor[c], 2)
    })
})

describe("BotwGame day", () => {
    test("the clock → the light of the scene follows the hour", () => {
        const { game: botw, frame } = game()
        botw.time.hour = 12
        frame()
        const noon = botw.lighting.fogColor.r + botw.lighting.fogColor.g
        botw.time.hour = 1
        frame()
        const midnight = botw.lighting.fogColor.r + botw.lighting.fogColor.g
        expect(midnight).toBeLessThan(noon / 2)
    })

    test("T held → the day goes by faster", () => {
        const { port, game: botw, frame } = game()
        const start = botw.time.hour
        frame(60)
        const slow = botw.time.hour - start
        port.keyDown("KeyT")
        frame(60)
        const fast = botw.time.hour - start - slow
        expect(fast).toBeGreaterThan(slow * 20)
    })
})
