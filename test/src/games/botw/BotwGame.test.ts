import { describe, expect, test } from "vitest"
import { Gpu } from "@game/core-src/engine/gpu/Gpu"
import { InputSystem } from "@game/core-src/engine/input/InputSystem"
import { Vec3 } from "@game/core-src/engine/math"
import { MOUSE_SENSITIVITY } from "@game/core-src/games/botw/ui/BotwControls"
import { BotwGame } from "@game/core-src/games/botw/ui/BotwGame"

import { fakeGfx, fakeGl } from "../../fixtures/fakeGl"
import { FakeInput } from "../../fixtures/fakeInput"

// --- Fixture builders ---

const FRAME = 1 / 60

/** A game over a fake GPU and a port the test drives, which it updates by whole frames. */
function game(): { port: FakeInput, game: BotwGame, frame: (frames?: number, dt?: number) => void } {
    const port = new FakeInput()
    const input = new InputSystem(port)
    const botw = new BotwGame(new Gpu(fakeGfx(fakeGl().gl)), input)
    const frame = (frames = 1, dt = FRAME): void => {
        for(let i = 0; i < frames; i++) botw.update(input.beginFrame(dt), 16 / 9, dt)
    }
    return { port, game: botw, frame }
}

// --- Tests ---

describe("BotwGame looking", () => {
    test("a locked mouse moved right → the heading turns right by the sensitivity", () => {
        const { port, game: botw, frame } = game()
        port.pointerLocked = true
        const before = botw.view.yaw
        port.mouseDelta(200, 0)
        frame()
        expect(botw.view.yaw - before).toBeCloseTo(200 * MOUSE_SENSITIVITY, 9)
    })

    test("a locked mouse moved down → the eye rises", () => {
        const { port, game: botw, frame } = game()
        port.pointerLocked = true
        const before = botw.view.elevation
        port.mouseDelta(0, 50)
        frame()
        expect(botw.view.elevation).toBeGreaterThan(before)
    })

    test("a mouse moved a very long way → the view stays short of straight up and straight down", () => {
        const { port, game: botw, frame } = game()
        port.pointerLocked = true
        port.mouseDelta(0, 100000)
        frame()
        expect(botw.view.elevation).toBeLessThan(Math.PI / 2)
        port.mouseDelta(0, -100000)
        frame()
        expect(botw.view.elevation).toBeGreaterThan(-Math.PI / 2)
    })

    test("a mouse moved far up → the view looks into the sky, the eye still above the traveler's feet", () => {
        const { port, game: botw, frame } = game()
        port.pointerLocked = true
        port.mouseDelta(0, -100000)
        frame(2)
        const eye = botw.view.eyeInto(new Vec3())
        expect(botw.view.elevation).toBeLessThan(0)
        expect(botw.view.target.z).toBeGreaterThan(eye.z)
        expect(eye.z).toBeGreaterThan(botw.player.body.position.z)
    })

    test("the wheel turned a long way → the distance stays within its limits", () => {
        const { port, game: botw, frame } = game()
        port.send({ type: "wheel", dx: 0, dy: 100 })
        frame()
        expect(botw.view.distance).toBeLessThanOrEqual(40)
        port.send({ type: "wheel", dx: 0, dy: -200 })
        frame()
        expect(botw.view.distance).toBeGreaterThanOrEqual(3)
    })
})

describe("BotwGame walking", () => {
    test("forward while heading north → the viewpoint goes toward -y", () => {
        const { port, game: botw, frame } = game()
        const { x, y } = botw.view.target
        port.keyDown("KeyW")
        frame(30)
        expect(botw.view.target.y).toBeLessThan(y - 1)
        expect(botw.view.target.x).toBeCloseTo(x, 6)
    })

    test("right while heading north → the viewpoint goes toward +x", () => {
        const { port, game: botw, frame } = game()
        const { x } = botw.view.target
        port.keyDown("KeyD")
        frame(30)
        expect(botw.view.target.x).toBeGreaterThan(x + 1)
    })

    test("forward after a quarter turn to the right → the viewpoint goes toward +x", () => {
        const { port, game: botw, frame } = game()
        const { x, y } = botw.view.target
        botw.view.yaw = Math.PI / 2
        port.keyDown("KeyW")
        frame(30)
        expect(botw.view.target.x).toBeGreaterThan(x + 1)
        expect(botw.view.target.y).toBeCloseTo(y, 5)
    })

    test("walking → the viewpoint follows the ground", () => {
        const { port, game: botw, frame } = game()
        port.keyDown("KeyW")
        frame(60)
        const { x, y } = botw.player.body.position
        const feet = botw.player.body.position.z
        expect(feet).toBeGreaterThan(botw.world.height(x, y) - 0.1)
        expect(feet).toBeLessThan(botw.world.height(x, y) + 0.5)
        expect(botw.player.body.grounded).toBe(true)
    })

    test("space → the traveler leaves the ground", () => {
        const { port, game: botw, frame } = game()
        frame(10)
        const start = botw.player.body.position.z
        port.keyDown("Space")
        frame(15)
        expect(botw.player.body.position.z).toBeGreaterThan(start + 0.5)
    })

    test("a frame twice as long → the traveler ends up where it would have, at the fixed step", () => {
        const a = game()
        const b = game()
        a.port.keyDown("KeyW")
        b.port.keyDown("KeyW")
        a.frame(60)
        b.frame(30, 2 * FRAME)
        expect(b.game.player.body.position.y).toBeCloseTo(a.game.player.body.position.y, 5)
    })

    test("starting → the viewpoint is over dry ground", () => {
        const { game: botw } = game()
        const { x, y } = botw.view.target
        expect(botw.world.height(x, y)).toBeGreaterThan(0)
    })

    test("running → covers more ground than walking", () => {
        const walking = game()
        const running = game()
        walking.port.keyDown("KeyW")
        running.port.keyDown("KeyW").keyDown("ShiftLeft")
        walking.frame(120)
        running.frame(120)
        const walked = Math.hypot(walking.game.player.body.position.y - walking.game.world.spawnPoint().y)
        const ran = Math.hypot(running.game.player.body.position.y - running.game.world.spawnPoint().y)
        expect(ran).toBeGreaterThan(walked + 2)
    })
})

describe("BotwGame levels of detail", () => {
    test("settled → every chunk is at a level, the fine one near and the coarse ones far", () => {
        const { game: botw, frame } = game()
        frame(120)
        const { chunks, groundLevels } = botw.stats
        expect(groundLevels.reduce((a, b) => a + b, 0)).toBe(chunks)
        expect(groundLevels[0]).toBeGreaterThan(0)
        expect(groundLevels[groundLevels.length - 1]).toBeGreaterThan(0)
        expect(groundLevels[0]).toBeLessThan(groundLevels[1] + groundLevels[2] + groundLevels[3])
    })

    test("walking → the levels follow, with no chunk left unbuilt", () => {
        const { port, game: botw, frame } = game()
        port.keyDown("KeyW").keyDown("ShiftLeft")
        frame(400)
        const { chunks, groundLevels, objectLevels, triangles } = botw.stats
        expect(groundLevels.reduce((a, b) => a + b, 0)).toBe(chunks)
        expect(objectLevels.reduce((a, b) => a + b, 0)).toBe(chunks)
        expect(triangles).toBeGreaterThan(0)
    })

    test("F3 → shows the debug panel, and again hides it", () => {
        const { port, game: botw, frame } = game()
        expect(botw.hud.debug).toBe(false)
        port.keyDown("F3")
        frame()
        expect(botw.hud.debug).toBe(true)
        port.keyUp("F3")
        port.keyDown("F3")
        frame()
        expect(botw.hud.debug).toBe(false)
    })
})

describe("BotwGame culling", () => {
    function seen(botw: BotwGame): number {
        let count = 0
        const painter = {
            model: () => { count++ }, push: () => {}, pop: () => {}, setTint: () => {},
            translate: () => {}, rotate: () => {},
        }
        botw.draw(painter as never)
        return count
    }

    test("looking one way → draws fewer models than all the chunks have", () => {
        const { game: botw, frame } = game()
        frame(120)
        const drawn = seen(botw)
        expect(drawn).toBeGreaterThan(0)
        expect(botw.stats.visible).toBeLessThan(botw.stats.chunks)
        expect(botw.stats.visible).toBeGreaterThan(0)
    })

    test("turning around → another set of chunks is seen, the count stays in bounds", () => {
        const { port, game: botw, frame } = game()
        frame(120)
        seen(botw)
        const before = botw.stats.visible
        port.pointerLocked = true
        port.mouseDelta(Math.PI / MOUSE_SENSITIVITY, 0)
        frame()
        seen(botw)
        expect(botw.stats.visible).toBeGreaterThan(0)
        expect(botw.stats.visible).toBeLessThan(botw.stats.chunks)
        expect(before).toBeGreaterThan(0)
    })

    test("the traveler's own chunk → always seen", () => {
        const { game: botw, frame } = game()
        frame(30)
        seen(botw)
        expect(botw.stats.visible).toBeGreaterThanOrEqual(1)
    })
})

describe("BotwGame ground", () => {
    test("started → the ground under the first view is drawn at once", () => {
        const { game: botw } = game()
        expect(botw.chunkCount).toBe(9)
    })

    test("a long walk → chunks come as the viewpoint goes, and the ones left behind are freed", () => {
        const { port, game: botw, frame } = game()
        port.keyDown("KeyW")
        frame(600)
        expect(botw.chunkCount).toBeGreaterThan(9)
        expect(botw.chunkCount).toBeLessThanOrEqual(11 * 11)
    })
})

describe("BotwGame pointer lock", () => {
    test("a click while free → the lock is asked for once", () => {
        const { port, frame } = game()
        port.mouseDown(0)
        frame()
        expect(port.lockRequests).toEqual([true])
        frame()
        expect(port.lockRequests).toEqual([true])
    })

    test("a click while locked → nothing asked", () => {
        const { port, frame } = game()
        port.pointerLocked = true
        port.mouseDown(0)
        frame()
        expect(port.lockRequests).toEqual([])
    })

    test("Escape while locked → the lock is released", () => {
        const { port, frame } = game()
        port.pointerLocked = true
        port.keyDown("Escape")
        frame()
        expect(port.lockRequests).toEqual([false])
        expect(port.pointerLocked).toBe(false)
    })

    test("the mouse moved while free → the view does not turn", () => {
        const { port, game: botw, frame } = game()
        const before = botw.view.yaw
        port.mouseDelta(500, 0)
        frame()
        expect(botw.view.yaw).toBe(before)
    })
})
