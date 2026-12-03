import { describe, expect, test } from "vitest"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { BattleScene } from "@game/core-src/games/mecard/ui/battle/BattleScene"
import { ZOOM_TIME } from "@game/core-src/games/mecard/ui/battle/BoardCamera"
import { BoardCameraInput } from "@game/core-src/games/mecard/ui/battle/BoardCameraInput"
import { BoardView } from "@game/core-src/games/mecard/ui/battle/BoardView"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"

import { uiSetup } from "../../../../fixtures/uiFixtures"
import { unit } from "../../sim/fixtures"

// --- Fixture builders ---

/** Units with no pictures. */
const NO_SPRITES = { of: () => null, shade: null, rope: null } as unknown as
    ConstructorParameters<typeof BoardView>[3]

/** The room the arenas are shown in, from the corner of the window. */
const ROOM = { left: 0, top: 0, right: 200, bottom: 200 }

/** An arena of a side, with a hero in its middle, shown in the room. */
function shown(side: number) {
    const setup = uiSetup()
    const on = new Battle(new Arena(side, side), 1)
    const hero = unit(on, side / 2, side / 2)
    const scene = new BattleScene()
    scene.add(hero)
    const board = new BoardView(setup.theme.font, setup.theme.white, scene, NO_SPRITES)
    board.fit(on, ROOM)
    const picked: Unit[] = []
    const reader = new BoardCameraInput(board, each => picked.push(each))
    /** Read what the port holds, as a frame of the screen does. */
    const read = (): void => reader.read(setup.frame(), { left: 0, top: 0 }, 1, 0.1)
    const at = board.positionOf(hero)
    return { setup, board, hero, picked, read, reader, at }
}

// --- Tests ---

describe("the mouse on a board over the plain square", () => {
    test("a press dragged → the arena follows the hand", () => {
        const { setup, board, picked, read, at } = shown(9)
        const before = board.camera.center
        const there = { x: at.x + 20, y: at.y }
        setup.port.send({ type: "pointer-down", button: 0, ...at }, { type: "pointer-move", ...there })
        setup.port.send({ type: "pointer-up", button: 0, ...there })
        read()
        expect(picked).toEqual([])
        expect(board.camera.center.x).toBeLessThan(before.x)
    })
})

describe("the mouse on a board over a large arena", () => {
    test("a press let go where it started → the unit picked, as it is let go", () => {
        const { setup, hero, picked, read, at } = shown(20)
        setup.port.send({ type: "pointer-down", button: 0, ...at })
        read()
        expect(picked).toEqual([])
        setup.port.send({ type: "pointer-up", button: 0, ...at })
        read()
        expect(picked).toEqual([hero])
    })

    test("a press dragged → the arena follows the hand, and nothing is picked", () => {
        const { setup, board, picked, read, at } = shown(20)
        const before = board.camera.center
        const there = { x: at.x + 20, y: at.y }
        setup.port.send({ type: "pointer-down", button: 0, ...at })
        setup.port.send({ type: "pointer-move", ...there })
        setup.port.send({ type: "pointer-up", button: 0, ...there })
        read()
        expect(picked).toEqual([])
        expect(board.camera.center.x).toBeLessThan(before.x)
        expect(board.camera.held).toBe(true)
    })

    test("a press still down after moving → dragging, until let go", () => {
        const { setup, read, reader, at } = shown(20)
        const there = { x: at.x + 20, y: at.y }
        setup.port.send({ type: "pointer-down", button: 0, ...at }, { type: "pointer-move", ...there })
        read()
        expect(reader.dragging).toBe(true)
        setup.port.send({ type: "pointer-up", button: 0, ...there })
        read()
        expect(reader.dragging).toBe(false)
    })

    test("the wheel turned away → a level closer", () => {
        const { setup, board, read, at } = shown(20)
        setup.port.send({ type: "pointer-move", ...at }, { type: "wheel", dx: 0, dy: -1 })
        read()
        board.camera.advance(ZOOM_TIME)
        expect(board.camera.layout({ width: 20, height: 20 }, ROOM).meter).toBe(18)
    })
})

describe("the keyboard on a board over a large arena", () => {
    test("a key of a side held → the view moves that way, until let go", () => {
        const { setup, board, read } = shown(20)
        const before = board.camera.center
        setup.port.keyDown("KeyD")
        read()
        const moved = board.camera.center
        expect(moved.x).toBeGreaterThan(before.x)
        setup.port.keyUp("KeyD")
        read()
        read()
        expect(board.camera.center).toEqual(moved)
    })
})
