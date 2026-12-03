import { describe, expect, test } from "vitest"
import { InputSystem } from "@game/core-src/engine/input/InputSystem"
import {
    emptyIntent, MOUSE_SENSITIVITY, readIntent, STICK_YAW_SPEED,
} from "@game/core-src/games/botw/ui/BotwControls"
import type { Intent } from "@game/core-src/games/botw/ui/BotwControls"

import { FakeInput } from "../../fixtures/fakeInput"

// --- Fixture builders ---

const FRAME = 1 / 60

/** The intent of one frame, after the test set up the devices. */
function intentOf(port: FakeInput, locked = false): Intent {
    port.pointerLocked = locked
    const input = new InputSystem(port)
    return readIntent(input.beginFrame(FRAME), FRAME, emptyIntent())
}

// --- Tests ---

describe("readIntent keys", () => {
    test("J pressed → the day set back", () => {
        expect(intentOf(new FakeInput().keyDown("KeyJ")).resetDay).toBe(true)
        expect(intentOf(new FakeInput()).resetDay).toBe(false)
    })

    test("V pressed → the flight toggled; Ctrl held → going down", () => {
        expect(intentOf(new FakeInput().keyDown("KeyV")).toggleFlight).toBe(true)
        expect(intentOf(new FakeInput().keyDown("ControlLeft")).descend).toBe(true)
    })
})

describe("readIntent walking", () => {
    test("nothing pressed → no move", () => {
        const intent = intentOf(new FakeInput())
        expect([intent.moveForward, intent.moveRight]).toEqual([0, 0])
    })

    test("the key at the W position → forward, whatever its name in the layout", () => {
        const intent = intentOf(new FakeInput().keyDown("KeyW"))
        expect(intent.moveForward).toBe(1)
        expect(intent.moveRight).toBe(0)
    })

    test("S and D → backward and right", () => {
        const intent = intentOf(new FakeInput().keyDown("KeyS").keyDown("KeyD"))
        expect(intent.moveForward).toBeLessThan(0)
        expect(intent.moveRight).toBeGreaterThan(0)
    })

    test("opposite keys together → cancel out", () => {
        const intent = intentOf(new FakeInput().keyDown("KeyW").keyDown("KeyS"))
        expect(intent.moveForward).toBe(0)
    })

    test("two keys at once → no faster than one", () => {
        const intent = intentOf(new FakeInput().keyDown("KeyW").keyDown("KeyD"))
        expect(Math.hypot(intent.moveForward, intent.moveRight)).toBeCloseTo(1, 6)
    })

    test("the left stick pushed up → forward, in proportion", () => {
        const intent = intentOf(new FakeInput().setPad(0, [], { leftY: -0.6 }))
        expect(intent.moveForward).toBeCloseTo(0.6, 6)
    })

    test("a stick barely off center → the dead zone ignores it", () => {
        const intent = intentOf(new FakeInput().setPad(0, [], { leftX: 0.1, rightX: 0.1 }))
        expect([intent.moveRight, intent.yawDelta]).toEqual([0, 0])
    })
})

describe("readIntent looking", () => {
    test("a locked mouse moved → turns the view by its sensitivity", () => {
        const intent = intentOf(new FakeInput().mouseDelta(100, 40), true)
        expect(intent.yawDelta).toBeCloseTo(100 * MOUSE_SENSITIVITY, 9)
        expect(intent.elevationDelta).toBeCloseTo(40 * MOUSE_SENSITIVITY, 9)
    })

    test("a free mouse moved → does not turn the view", () => {
        const intent = intentOf(new FakeInput().mouseDelta(100, 40), false)
        expect([intent.yawDelta, intent.elevationDelta]).toEqual([0, 0])
    })

    test("the right stick pushed right → turns right for the time of the frame", () => {
        const intent = intentOf(new FakeInput().setPad(0, [], { rightX: 1 }))
        expect(intent.yawDelta).toBeCloseTo(STICK_YAW_SPEED * FRAME, 9)
    })

    test("the wheel turned toward the user → pulls the camera back", () => {
        const intent = intentOf(new FakeInput().send({ type: "wheel", dx: 0, dy: 2 }))
        expect(intent.zoom).toBe(2)
    })
})

describe("readIntent the lock", () => {
    test("a click while the pointer is free → asks for the lock", () => {
        expect(intentOf(new FakeInput().mouseDown(0)).requestLock).toBe(true)
    })

    test("a click while the pointer is locked → asks for nothing", () => {
        expect(intentOf(new FakeInput().mouseDown(0), true).requestLock).toBe(false)
    })

    test("the right button → asks for nothing", () => {
        expect(intentOf(new FakeInput().mouseDown(2)).requestLock).toBe(false)
    })

    test("Escape → gives the pointer back", () => {
        expect(intentOf(new FakeInput().keyDown("Escape"), true).releaseLock).toBe(true)
    })

    test("a click already consumed by the interface → asks for nothing", () => {
        const port = new FakeInput().mouseDown(0)
        const frame = new InputSystem(port).beginFrame(FRAME)
        for(const event of frame.events) frame.consume(event)
        expect(readIntent(frame, FRAME, emptyIntent()).requestLock).toBe(false)
    })
})
