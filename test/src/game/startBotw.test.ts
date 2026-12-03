import { describe, expect, test } from "vitest"
import { MemoryAssets } from "@game/core-src/engine/assets/MemoryAssets"
import { SaveSlot } from "@game/core-src/engine/save"
import { MemoryStorage } from "@game/core-src/engine/save/MemoryStorage"
import { startBotw } from "@game/core-src/game/startBotw"
import { WORLD_SAVE_FORMAT, WORLD_SLOT_KEY } from "@game/core-src/games/botw/sim/WorldSave"
import type { GfxPort } from "@game/core-src/platform/GfxPort"
import type { LoopPort } from "@game/core-src/platform/LoopPort"
import type { Platform } from "@game/core-src/platform/Platform"

import { fakeGfx, fakeGl } from "../fixtures/fakeGl"
import { FakeInput } from "../fixtures/fakeInput"

// --- Fixture builders ---

/** A loop that runs a frame only when the test asks for one. */
class ManualLoop implements LoopPort {


    frame: ((dtMs: number) => void)|null = null

    start(frame: (dtMs: number) => void): void { this.frame = frame }

    stop(): void { this.frame = null }

    step(dtMs: number): void {
        if(!this.frame) throw new Error("ManualLoop not started. Call start() first.")
        this.frame(dtMs)
    }
}

function platform(surface: GfxPort, loop: LoopPort): Platform {
    return {
        gfx: surface, loop, input: new FakeInput(), clipboard: { read: async() => "", write: async() => {} },
        assets: new MemoryAssets(), storage: new MemoryStorage(),
    }
}

/** Let the promises of the storage settle. */
async function settle(): Promise<void> {
    for(let i = 0; i < 5; i++) await new Promise(resolve => setTimeout(resolve, 0))
}

// --- Tests ---

describe("startBotw", () => {
    test("one frame → the landscape drawn with depth, then presented", () => {
        const fake = fakeGl()
        const surface = fakeGfx(fake.gl, 1280, 720)
        const loop = new ManualLoop()
        startBotw(platform(surface, loop))
        loop.step(16)
        expect(fake.callsOf("drawElements").length).toBeGreaterThan(0)
        expect(fake.callsOf("clear").length).toBeGreaterThan(0)
        expect(surface.presented).toBe(1)
    })

    test("several frames → the camera keeps turning without error", () => {
        const fake = fakeGl()
        const loop = new ManualLoop()
        startBotw(platform(fakeGfx(fake.gl, 1280, 720), loop))
        for(let i = 0; i < 10; i++) loop.step(16)
        expect(fake.callsOf("drawElements").length).toBeGreaterThan(0)
    })

    test("a window resized → the next frame still draws", () => {
        const fake = fakeGl()
        const surface = fakeGfx(fake.gl, 1280, 720)
        const loop = new ManualLoop()
        startBotw(platform(surface, loop))
        loop.step(16)
        const before = fake.callsOf("drawElements").length
        surface.resize(640, 480)
        loop.step(16)
        expect(fake.callsOf("drawElements").length).toBeGreaterThan(before)
    })

    test("a depth that can be read → the scene drawn off screen, then brought to the screen", () => {
        const fake = fakeGl()
        const loop = new ManualLoop()
        startBotw(platform(fakeGfx(fake.gl, 1280, 720), loop))
        fake.resetWrites()
        loop.step(16)
        const offScreen = [...fake.writes.keys()].filter(framebuffer => framebuffer !== null)
        expect(offScreen.length).toBeGreaterThanOrEqual(2)
        expect(fake.writes.get(null)).toBeGreaterThan(0)
    })

    test("no depth that can be read → the scene drawn straight on the screen", () => {
        const fake = fakeGl({ depthTexture: false })
        const loop = new ManualLoop()
        startBotw(platform(fakeGfx(fake.gl, 1280, 720), loop))
        fake.resetWrites()
        loop.step(16)
        expect([...fake.writes.keys()]).toEqual([null])
    })

    test("disposed → the game is saved, and the next start finds the save", async() => {
        const storage = new MemoryStorage()
        const first = new ManualLoop()
        const keys = new FakeInput()
        const base = platform(fakeGfx(fakeGl().gl), first)
        const running = startBotw({ ...base, input: keys, storage })
        await settle()
        keys.keyDown("KeyW")
        for(let i = 0; i < 30; i++) first.step(16)
        running.remove()
        await settle()
        const opened = await storage.open()
        expect(opened).not.toBeNull()
        const slot = new SaveSlot(opened!, WORLD_SLOT_KEY, WORLD_SAVE_FORMAT)
        const save = await slot.load()
        expect(save).not.toBeNull()
        expect(save!.seed).toBe(1207)
        await opened!.close()

        // The next start goes back to it: its first save holds the same place.
        const second = new ManualLoop()
        const again = startBotw({ ...platform(fakeGfx(fakeGl().gl), second), storage })
        await settle()
        second.step(16)
        again.remove()
        await settle()
        const reopened = await storage.open()
        const kept = await new SaveSlot(reopened!, WORLD_SLOT_KEY, WORLD_SAVE_FORMAT).load()
        expect(kept!.x).toBeCloseTo(save!.x, 0)
        expect(kept!.y).toBeCloseTo(save!.y, 0)
        await reopened!.close()
    })

    test("a save that cannot be read → the game starts all the same", async() => {
        const storage = new MemoryStorage()
        const opened = await storage.open()
        await opened!.write(WORLD_SLOT_KEY, new Uint8Array([1, 2, 3]))
        await opened!.close()
        const loop = new ManualLoop()
        const warnings: string[] = []
        const warn = console.warn
        console.warn = (text: string) => warnings.push(text)
        try {
            startBotw({ ...platform(fakeGfx(fakeGl().gl), loop), storage })
            await settle()
            loop.step(16)
        } finally {
            console.warn = warn
        }
        expect(warnings.length).toBeGreaterThan(0)
        expect(loop.frame).not.toBeNull()
    })

    test("dispose → loop stopped", () => {
        const fake = fakeGl()
        const loop = new ManualLoop()
        startBotw(platform(fakeGfx(fake.gl), loop)).remove()
        expect(loop.frame).toBeNull()
    })
})
