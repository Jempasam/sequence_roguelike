import { describe, expect, test } from "vitest"
import { MOUSE } from "@game/core-src/engine/input/InputEvent"
import { InputSystem } from "@game/core-src/engine/input/InputSystem"

import { FakeInput } from "../../fixtures/fakeInput"

// --- Fixture builders ---

const FRAME = 1 / 60

function system(): { port: FakeInput, input: InputSystem } {
    const port = new FakeInput()
    return { port, input: new InputSystem(port) }
}

// --- Tests ---

describe("InputSystem pointer lock", () => {
    test("a lock asked → the port is asked, and the next frame says it is locked", () => {
        const { port, input } = system()
        expect(input.beginFrame(FRAME).pointerLocked).toBe(false)
        input.setPointerLock(true)
        expect(port.lockRequests).toEqual([true])
        expect(input.beginFrame(FRAME).pointerLocked).toBe(true)
    })

    test("a lock the platform refuses → the frame stays unlocked", () => {
        const { port, input } = system()
        port.grantsLock = false
        input.setPointerLock(true)
        expect(input.beginFrame(FRAME).pointerLocked).toBe(false)
    })

    test("a lock the platform takes back → the next frame says so", () => {
        const { port, input } = system()
        input.setPointerLock(true)
        expect(input.beginFrame(FRAME).pointerLocked).toBe(true)
        port.pointerLocked = false
        expect(input.beginFrame(FRAME).pointerLocked).toBe(false)
    })

    test("a lock released → the port is asked, and the frame is unlocked", () => {
        const { port, input } = system()
        input.setPointerLock(true)
        input.setPointerLock(false)
        expect(port.lockRequests).toEqual([true, false])
        expect(input.beginFrame(FRAME).pointerLocked).toBe(false)
    })
})

describe("InputSystem pointer deltas", () => {
    test("two moves in a frame → both are events, and the frame holds their sum", () => {
        const { port, input } = system()
        port.mouseDelta(3, -1).mouseDelta(4, 5)
        const frame = input.beginFrame(FRAME)
        expect(frame.events.map(event => [event.type, event.dx, event.dy]))
            .toEqual([["pointer-delta", 3, -1], ["pointer-delta", 4, 5]])
        expect(frame.pointerDeltaX).toBe(7)
        expect(frame.pointerDeltaY).toBe(4)
    })

    test("a frame without a move → the sum starts again at zero", () => {
        const { port, input } = system()
        port.mouseDelta(10, 10)
        input.beginFrame(FRAME)
        const frame = input.beginFrame(FRAME)
        expect(frame.pointerDeltaX).toBe(0)
        expect(frame.pointerDeltaY).toBe(0)
    })

    test("a move → comes from the mouse, and counts as using it", () => {
        const { port, input } = system()
        port.mouseDelta(1, 0)
        const frame = input.beginFrame(FRAME)
        expect(frame.events[0].device).toBe(MOUSE)
        expect(frame.lastDevice).toBe(MOUSE)
    })

    test("a move → leaves the position of the pointer where it was", () => {
        const { port, input } = system()
        port.send({ type: "pointer-move", x: 40, y: 50 }).mouseDelta(9, 9)
        const frame = input.beginFrame(FRAME)
        expect(frame.pointerX).toBe(40)
        expect(frame.pointerY).toBe(50)
    })
})
