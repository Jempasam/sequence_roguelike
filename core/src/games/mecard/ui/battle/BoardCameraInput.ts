import type { InputEvent, InputFrame } from "../../../../engine/input"
import type { Point } from "../../../../engine/math"
import type { Unit } from "../../sim/battle/Unit"

import type { BoardView } from "./BoardView"

/** How far a press must move before it drags the arena rather than clicking it, in virtual pixels. */
const DRAG_START = 4

/** How fast the keys held move the view, in virtual pixels per second. */
const PAN_SPEED = 240

/** The keys that move the view, by physical position, and the way each drags the arena. */
const PAN_KEYS: ReadonlyMap<string, readonly [number, number]> = new Map([
    ["KeyA", [1, 0]], ["ArrowLeft", [1, 0]],
    ["KeyD", [-1, 0]], ["ArrowRight", [-1, 0]],
    ["KeyW", [0, 1]], ["ArrowUp", [0, 1]],
    ["KeyS", [0, -1]], ["ArrowDown", [0, -1]],
])

/** The characters typed that come a level closer, and farther, whatever the layout of the keyboard. */
const ZOOM_STEPS: ReadonlyMap<string, number> = new Map([["+", 1], ["=", 1], ["-", -1]])

/** The top left corner of a room, in virtual pixels. */
interface Corner {
    readonly left: number
    readonly top: number
}

/** A press on the arena, which may drag it: where it started, where the pointer was last, and did it move? */
interface Press {
    readonly start: Point
    last: Point
    moved: boolean
}

/**
 * What the mouse and the keyboard do to the arena of a board: picking a unit, moving the view and zooming it.
 *
 * @remarks
 * Only what the interface left is read: an event it consumed does nothing here. A unit is picked as the
 * button comes up without having dragged the arena.
 */
export class BoardCameraInput {


    constructor(
        private readonly board: BoardView,

        /** What a click on a unit does. */
        private readonly onPick: (unit: Unit) => void,
    ){}


    /** Is the arena being dragged by the pointer? */
    public get dragging(): boolean { return this.#press?.moved ?? false }

    /**
     * Read the input of a frame.
     *
     * @param room - Where the top left corner of the room of the board lies, in virtual pixels.
     * @param scale - How many physical pixels a virtual one takes.
     * @param dt - The time since the frame before, in seconds.
     */
    public read(input: InputFrame, room: Corner, scale: number, dt: number): void {
        const at = (x: number, y: number): Point => ({ x: x / scale - room.left, y: y / scale - room.top })
        for(const event of input.events) this.#hear(event, input, at)
        // A BUTTON OR A KEY LET GO WHILE NOTHING READ THE INPUT HOLDS NOTHING ANYMORE //
        if(!input.isMouseHeld(0)) this.#press = null
        const { camera } = this.board
        for(const code of this.#held) if(!input.isKeyHeld(code)) this.#held.delete(code)
        // THE KEYS HELD //
        let across = 0
        let down = 0
        for(const code of this.#held){
            const [x, y] = PAN_KEYS.get(code)!
            across += x
            down += y
        }
        const stride = PAN_SPEED * dt
        if(across !== 0 || down !== 0) camera.pan(Math.sign(across) * stride, Math.sign(down) * stride)
    }


    #press: Press|null = null

    /** The keys held that move the view, their press left by the interface. */
    readonly #held = new Set<string>()

    /** The notches of the wheel short of a whole one. */
    #wheel = 0

    #hear(event: InputEvent, input: InputFrame, at: (x: number, y: number) => Point): void {
        const { camera } = this.board
        switch(event.type){
            case "pointer-down": {
                if(event.button !== 0 || event.consumed) return
                const point = at(event.x, event.y)
                if(!this.board.shows(point)) return
                this.#press = { start: point, last: point, moved: false }
                return
            }
            case "pointer-move": {
                const press = this.#press
                if(!press) return
                const point = at(event.x, event.y)
                press.moved ||= Math.hypot(point.x - press.start.x, point.y - press.start.y) > DRAG_START
                if(!press.moved) return
                const from = this.board.groundAt(press.last)
                const to = this.board.groundAt(point)
                camera.pan(to.x - from.x, to.y - from.y)
                press.last = point
                return
            }
            case "pointer-up": {
                const press = this.#press
                if(event.button !== 0 || !press) return
                this.#press = null
                if(!press.moved && !event.consumed) this.#click(at(event.x, event.y))
                return
            }
            case "wheel": {
                const point = at(input.pointerX, input.pointerY)
                if(event.consumed || !this.board.shows(point)) return
                this.#wheel += event.dy
                const notches = Math.trunc(this.#wheel)
                this.#wheel -= notches
                // The wheel turned toward the user goes farther.
                camera.zoom(-notches, this.board.groundAt(point))
                return
            }
            case "key-down":
                if(event.consumed) return
                if(PAN_KEYS.has(event.code)) this.#held.add(event.code)
                return
            case "key-up":
                this.#held.delete(event.code)
                return
            case "text":
                if(!event.consumed) camera.zoom(ZOOM_STEPS.get(event.text) ?? 0)
                return
            default:
                return
        }
    }

    /** Look where a mark of the edge points, else pick the unit there. */
    #click(point: Point): void {
        const marked = this.board.markAt(point.x, point.y)
        if(marked){
            this.board.camera.hold()
            this.board.camera.centerOn(this.board.scene.of(marked)?.position ?? marked.position)
            return
        }
        const unit = this.board.unitAt(point.x, point.y)
        if(unit) this.onPick(unit)
    }
}
