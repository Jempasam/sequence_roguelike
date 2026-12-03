import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import {
    BoardCamera,
    FOLLOW_PADDING,
    SCROLL_PADDING,
    ZOOM_TIME,
} from "@game/core-src/games/mecard/ui/battle/BoardCamera"
import type { Placement } from "@game/core-src/games/mecard/ui/battle/BoardCamera"

// --- Fixture builders ---

/** An arena of 20 by 20, which takes 9 pixels a meter whole in the room. */
const LARGE = { width: 20, height: 20 }

/** A room of 200 pixels. */
const ROOM = { left: 0, top: 0, right: 200, bottom: 200 }

const NOWHERE = { left: false, top: false, right: false, bottom: false }

/** A camera over the large arena, laid out in the room. */
function active(): { camera: BoardCamera, placed: () => Placement } {
    const camera = new BoardCamera()
    camera.layout(LARGE, ROOM)
    return { camera, placed: () => camera.layout(LARGE, ROOM) }
}

/** Zoom some levels, and let the zoom get there. */
function zoomed(camera: BoardCamera, steps: number, anchor?: { x: number, y: number }): void {
    camera.zoom(steps, anchor)
    camera.advance(ZOOM_TIME)
}

/** The point of the arena under a pixel of the room, in meters. */
function under({ meter, left, top }: Placement, x: number, y: number): [number, number] {
    return [(x - left) / meter, (y - top) / meter]
}

// --- Tests ---

describe("a camera over the plain square", () => {
    const size = { width: 9, height: 9 }
    const room = { left: 0, top: 0, right: 70, bottom: 70 }

    test("however small the room → fitted whole, centered under its headroom", () => {
        const camera = new BoardCamera()
        expect(camera.layout(size, room)).toEqual({ meter: 7, left: 4, top: 6 })
        expect(camera.follows).toBe(false)
        expect(camera.beyond()).toEqual(NOWHERE)
    })

    test("a room wider than high → at the closest whole scale it fits at, in its middle", () => {
        const camera = new BoardCamera()
        const placed = camera.layout(size, { left: 0, top: 0, right: 480, bottom: 270 })
        expect(placed).toEqual({ meter: 24, left: 132, top: 36 })
    })

    test("dragged → moved", () => {
        const camera = new BoardCamera()
        const before = camera.layout(size, room)
        camera.pan(14, 7)
        expect(camera.layout(size, room)).toEqual({ meter: 7, left: before.left + 14, top: before.top + 7 })
    })

    test("a point followed → not followed", () => {
        const camera = new BoardCamera()
        const before = camera.layout(size, room)
        camera.follow(new Vector2(0, 0), 1)
        expect(camera.layout(size, room)).toEqual(before)
    })
})

describe("the level a larger arena is first shown at", () => {
    test.each([
        { room: "too small for it whole", size: LARGE, side: 200, meter: 12 },
        { room: "holding it at no whole scale", size: { width: 15, height: 13 }, side: 220, meter: 12 },
        { room: "that holds it at twice the scale of the sprites", size: LARGE, side: 600, meter: 24 },
    ])("a room $room → a whole scale of the sprites", ({ size, side, meter }) => {
        const camera = new BoardCamera()
        expect(camera.layout(size, { left: 0, top: 0, right: side, bottom: side }).meter).toBe(meter)
        expect(camera.follows).toBe(true)
    })

    test.each([
        { size: LARGE, side: 200 },
        { size: { width: 15, height: 13 }, side: 220 },
        { size: LARGE, side: 600 },
    ])("closer then farther back → found again, in a room of $side", ({ size, side }) => {
        const camera = new BoardCamera()
        const room = { left: 0, top: 0, right: side, bottom: side }
        const first = camera.layout(size, room).meter
        zoomed(camera, 1)
        zoomed(camera, -1)
        expect(camera.layout(size, room).meter).toBe(first)
    })

    test("an arena that holds whole at a whole scale → no farther level", () => {
        const camera = new BoardCamera()
        const size = { width: 15, height: 13 }
        const room = { left: 0, top: 0, right: 220, bottom: 220 }
        camera.layout(size, room)
        zoomed(camera, -5)
        expect(camera.layout(size, room).meter).toBe(12)
    })
})

describe("a camera over a large arena", () => {
    test("a large arena that does not hold whole → at the scale of the sprites, on its middle", () => {
        const { placed } = active()
        expect(placed()).toEqual({ meter: 12, left: -20, top: -20 })
    })

    test("dragged far to a side → the middle of the room stops a padding past that side of the arena", () => {
        const { camera, placed } = active()
        camera.pan(10_000, 0)
        expect(placed().left).toBe(100 + SCROLL_PADDING * 12)
        camera.pan(-10_000, 0)
        expect(placed().left + 20 * placed().meter).toBe(100 - SCROLL_PADDING * 12)
    })

    test("dragged far down → the middle stops over the room kept over the arena, and a padding", () => {
        const { camera, placed } = active()
        camera.pan(0, 10_000)
        expect(placed().top).toBe(100 + (0.75 + SCROLL_PADDING) * 12)
    })

    test("the arena going on past a side → told of that side, and of no side it stops at", () => {
        const { camera } = active()
        expect(camera.beyond()).toEqual({ left: true, top: true, right: true, bottom: true })
        camera.pan(10_000, 10_000)
        camera.layout(LARGE, ROOM)
        expect(camera.beyond()).toEqual({ left: false, top: false, right: true, bottom: true })
    })

    test("the arena going on past a part of the room alone → told for that part, not for the room", () => {
        const camera = new BoardCamera()
        const size = { width: 9, height: 9 }
        camera.layout(size, { left: 0, top: 0, right: 480, bottom: 270 })
        expect(camera.beyond()).toEqual(NOWHERE)
        expect(camera.beyond({ left: 140, top: 0, right: 340, bottom: 270 }))
            .toEqual({ left: true, top: false, right: true, bottom: false })
    })

    test("the whole arena in the room → no side told, though the padding may be scrolled", () => {
        const { camera } = active()
        zoomed(camera, -5)
        expect(camera.beyond()).toEqual(NOWHERE)
    })

    test("closer around a point → the point of the arena under it stays there", () => {
        const { camera, placed } = active()
        const before = under(placed(), 50, 60)
        zoomed(camera, 1, { x: 50, y: 60 })
        expect(placed().meter).toBe(18)
        const after = under(placed(), 50, 60)
        expect(after[0]).toBeCloseTo(before[0], 1)
        expect(after[1]).toBeCloseTo(before[1], 1)
    })

    test("farther and closer than its levels → stops at the whole arena, and at the closest", () => {
        const { camera, placed } = active()
        zoomed(camera, -5)
        expect(placed()).toEqual({ meter: 9, left: 10, top: 10 })
        zoomed(camera, 10)
        expect(placed().meter).toBe(36)
    })

    test("a zoom → on its way from a level to the next, then exactly on it", () => {
        const { camera, placed } = active()
        camera.zoom(1)
        expect(placed().meter).toBe(12)
        expect(camera.settledMeter).toBe(18)
        camera.advance(ZOOM_TIME / 2)
        expect(placed().meter).toBeGreaterThan(12)
        expect(placed().meter).toBeLessThan(18)
        camera.advance(ZOOM_TIME)
        expect(placed().meter).toBe(18)
    })

    test("all along a zoom → the point of the arena under the anchor stays there", () => {
        const { camera, placed } = active()
        const before = under(placed(), 50, 60)
        camera.zoom(1, { x: 50, y: 60 })
        for(let frame = 0; frame < 6; frame++){
            camera.advance(ZOOM_TIME / 5)
            const now = under(placed(), 50, 60)
            expect(now[0]).toBeCloseTo(before[0], 0)
            expect(now[1]).toBeCloseTo(before[1], 0)
        }
    })

    test("a second step on the way → two levels from where it started", () => {
        const { camera, placed } = active()
        camera.zoom(1)
        camera.advance(ZOOM_TIME / 2)
        const halfway = placed().meter
        camera.zoom(1)
        expect(placed().meter).toBeCloseTo(halfway)
        camera.advance(ZOOM_TIME)
        expect(placed().meter).toBe(24)
    })

    test("a drag during a zoom → both told, the arena carried by the hand", () => {
        const still = active()
        zoomed(still.camera, 1, { x: 100, y: 100 })
        const dragged = active()
        dragged.camera.zoom(1, { x: 100, y: 100 })
        dragged.camera.advance(ZOOM_TIME / 2)
        dragged.camera.pan(10, 0)
        dragged.camera.advance(ZOOM_TIME)
        expect(dragged.placed().meter).toBe(18)
        expect(dragged.placed().left).toBe(still.placed().left + 10)
    })

    test("a point followed during a zoom → the zoom goes on, around it", () => {
        const { camera, placed } = active()
        camera.zoom(1, { x: 0, y: 0 })
        camera.resume()
        camera.follow(new Vector2(25, 10), 10)
        const pointed = camera.center
        camera.advance(ZOOM_TIME)
        expect(placed().meter).toBe(18)
        expect(camera.center.x).toBeCloseTo(pointed.x)
    })

    test("a point followed well inside the room → not moved", () => {
        const { camera } = active()
        const before = camera.center
        camera.follow(new Vector2(11, 10), 1)
        expect(camera.center).toEqual(before)
    })

    test("a point followed near an edge, still shown → not moved", () => {
        const { camera } = active()
        const before = camera.center
        camera.follow(new Vector2(18, 10), 10)
        expect(camera.center).toEqual(before)
    })

    test("a point followed past an edge → caught up with a part at a time, to a padding inside it", () => {
        const { camera, placed } = active()
        camera.follow(new Vector2(22, 10), 0.1)
        const goal = 22 - (100 - FOLLOW_PADDING * 12) / 12
        expect(camera.center.x).toBeGreaterThan(10)
        expect(camera.center.x).toBeLessThan(goal)
        camera.follow(new Vector2(22, 10), 10)
        expect(camera.center.x).toBeCloseTo(goal)
        expect(camera.center.y).toBe(10)
        expect(placed().left + 22 * 12).toBeCloseTo(200 - FOLLOW_PADDING * 12, 0)
    })

    test("a point of the room out of its clear part → brought a padding inside that part", () => {
        const { camera, placed } = active()
        const clear = { left: 0, top: 0, right: 100, bottom: 200 }
        camera.follow(new Vector2(12, 10), 10, clear)
        const { meter, left } = placed()
        expect(left + 12 * meter).toBeCloseTo(100 - FOLLOW_PADDING * meter, 0)
    })

    test.each([
        { gesture: "a drag", act: (camera: BoardCamera) => camera.pan(5, 0) },
        { gesture: "a zoom", act: (camera: BoardCamera) => camera.zoom(1) },
    ])("$gesture → it follows nothing, until told to again", ({ act }) => {
        const { camera } = active()
        act(camera)
        camera.advance(ZOOM_TIME)
        const held = camera.center
        camera.follow(new Vector2(0, 0), 1)
        expect(camera.center).toEqual(held)
        camera.resume()
        camera.follow(new Vector2(0, 0), 1)
        expect(camera.center).not.toEqual(held)
    })

    test("reset → free to follow, and back to its first level on the next layout", () => {
        const { camera, placed } = active()
        camera.zoom(1)
        camera.reset()
        expect(camera.held).toBe(false)
        expect(placed().meter).toBe(12)
    })

    test("pointed at a spot before the layout of another arena → on that spot there", () => {
        const { camera } = active()
        camera.reset()
        camera.centerOn(new Vector2(20, 15))
        camera.layout({ width: 30, height: 30 }, ROOM)
        expect(camera.center).toEqual(new Vector2(20, 15))
    })
})
