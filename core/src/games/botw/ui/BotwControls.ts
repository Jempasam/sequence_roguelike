import { STICK_DEADZONE } from "../../../engine/input"
import type { InputFrame } from "../../../engine/input"

/** How far the view turns for each pixel the locked mouse moves, in radians. */
export const MOUSE_SENSITIVITY = 0.0025

/** How fast the right stick turns the view when pushed all the way, in radians per second. */
export const STICK_YAW_SPEED = 2.6
export const STICK_ELEVATION_SPEED = 1.6

/** The keys that move, by their physical position: the same ones whatever the layout of the keyboard. */
const FORWARD = ["KeyW", "ArrowUp"]
const BACKWARD = ["KeyS", "ArrowDown"]
const LEFT = ["KeyA", "ArrowLeft"]
const RIGHT = ["KeyD", "ArrowRight"]

/** What the player wants this frame, read from the devices. */
export interface Intent {
    /** How much to walk along the heading, from -1 (backward) to 1 (forward). */
    moveForward: number

    /** How much to walk to the right of the heading, from -1 to 1. */
    moveRight: number

    /** How much to turn the view to the right, in radians. */
    yawDelta: number

    /** How much to raise the eye, in radians: positive looks down at the target from higher. */
    elevationDelta: number

    /** How far to pull the camera back, in wheel notches: negative brings it closer. */
    zoom: number

    /** Is the jump held? */
    jump: boolean

    /** Is the run held? */
    run: boolean

    /** Did the player click while the pointer is free, to lock it? */
    requestLock: boolean

    /** Did the player press the key that gives the pointer back? */
    releaseLock: boolean

    /** Did the player press the key that shows or hides the debug panel? */
    toggleDebug: boolean

    /** Did the player press the key to act on what is in reach? */
    interact: boolean

    /** Is the key that makes the day go by fast held? */
    fastTime: boolean

    /** Did the player press the key that starts or ends the flight? */
    toggleFlight: boolean

    /** Is the key that goes down, in flight, held? */
    descend: boolean

    /** Did the player press the key that sets the time back to the morning? */
    resetDay: boolean
}

/** An intent of nothing, to be filled by {@link readIntent} each frame. */
export function emptyIntent(): Intent {
    return {
        moveForward: 0, moveRight: 0, yawDelta: 0, elevationDelta: 0, zoom: 0,
        jump: false, run: false, requestLock: false, releaseLock: false, toggleDebug: false,
        interact: false, fastTime: false, toggleFlight: false, descend: false,
        resetDay: false,
    }
}

/**
 * Read what the player wants from the input of a frame: the keyboard and the left stick to walk, the locked
 * mouse and the right stick to look, the wheel to zoom.
 *
 * @param out - Where the intent goes, reused from frame to frame.
 */
export function readIntent(frame: InputFrame, dt: number, out: Intent): Intent {
    let forward = axis(frame, FORWARD, BACKWARD)
    let right = axis(frame, RIGHT, LEFT)
    let yaw = 0
    let elevation = 0
    let jump = frame.isKeyHeld("Space")
    let run = frame.isKeyHeld("ShiftLeft") || frame.isKeyHeld("ShiftRight")
    for(const pad of frame.gamepads){
        jump ||= pad.buttons.south
        run ||= pad.buttons.l1 || pad.buttons.l3
        const { leftX, leftY, rightX, rightY } = pad.axes
        if(Math.hypot(leftX, leftY) > STICK_DEADZONE){
            right += leftX
            forward -= leftY
        }
        if(Math.hypot(rightX, rightY) > STICK_DEADZONE){
            yaw += rightX * STICK_YAW_SPEED * dt
            elevation += rightY * STICK_ELEVATION_SPEED * dt
        }
    }
    const length = Math.hypot(forward, right)
    if(length > 1){
        forward /= length
        right /= length
    }
    out.moveForward = forward
    out.moveRight = right
    if(frame.pointerLocked){
        yaw += frame.pointerDeltaX * MOUSE_SENSITIVITY
        elevation += frame.pointerDeltaY * MOUSE_SENSITIVITY
    }
    out.yawDelta = yaw
    out.elevationDelta = elevation
    out.zoom = 0
    out.jump = jump
    out.run = run
    out.requestLock = false
    out.releaseLock = false
    out.toggleDebug = false
    out.interact = false
    out.fastTime = frame.isKeyHeld("KeyT")
    out.toggleFlight = false
    out.resetDay = false
    out.descend = frame.isKeyHeld("ControlLeft") || frame.isKeyHeld("ControlRight")
    for(const pad of frame.gamepads) out.descend ||= pad.buttons.east
    for(const event of frame.events){
        if(event.type === "wheel") out.zoom += event.dy
        else if(event.consumed) continue
        else if(event.type === "pointer-down" && event.button === 0) out.requestLock = !frame.pointerLocked
        else if(event.type === "key-down" && event.code === "Escape") out.releaseLock = true
        else if(event.type === "key-down" && event.code === "F3") out.toggleDebug = true
        else if(event.type === "key-down" && event.code === "KeyE") out.interact = true
        else if(event.type === "key-down" && event.code === "KeyV") out.toggleFlight = true
        else if(event.type === "key-down" && event.code === "KeyJ") out.resetDay = true
    }
    return out
}

/** One of two opposite directions held, as 1, -1, or 0 when neither or both are. */
function axis(frame: InputFrame, positive: readonly string[], negative: readonly string[]): number {
    const up = positive.some(code => frame.isKeyHeld(code))
    const down = negative.some(code => frame.isKeyHeld(code))
    return (up ? 1 : 0) - (down ? 1 : 0)
}
