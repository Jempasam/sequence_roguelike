import { CharacterController } from "../physics/CharacterController"
import type { CharacterInput, Ground } from "../physics/CharacterController"

/** How fast the traveler turns to face where it walks, in radians per second. */
const TURN_SPEED = 12

/** What the player wants for a step, in terms of the view. */
export interface PlayerIntent {
    /** How much to walk along the heading of the view, from -1 to 1. */
    forward: number

    /** How much to walk to the right of the heading of the view, from -1 to 1. */
    right: number

    /** The heading of the view: 0 looks toward -y, a quarter turn toward +x. */
    viewYaw: number

    run: boolean
    jump: boolean

    /** Is the key that goes down, in flight, held? */
    descend: boolean
}

/** How fast the traveler flies, in metres per second, and how much faster with the run held. */
export const FLY_SPEED = 40
export const FLY_BOOST = 6

/** How high above the ground a flight keeps the feet at the least, in metres. */
const FLY_CLEARANCE = 0.5

/**
 * The traveler: a walking body and the way it faces.
 *
 * @remarks
 * It walks where the stick points relative to the view, and turns to face that way. Its heading uses the one
 * of the view: 0 faces -y, and a quarter turn faces +x.
 */
export class Player {

    /** The body that walks, jumps and falls. */
    public readonly body = new CharacterController()

    /** The way it faces, as the heading of a view. */
    public yaw = 0

    /** Where it was before the last step, to interpolate the facing with. */
    public previousYaw = 0

    /**
     * Is it flying? It then goes along the heading of the view, up with the jump and down with the descent,
     * fast, through everything but the ground, with no weight. Landing is turning it off: the body falls.
     */
    public flying = false


    /** Put the traveler somewhere, facing a heading. */
    public place(x: number, y: number, z: number, yaw: number): void {
        this.body.teleport(x, y, z)
        this.yaw = yaw
        this.previousYaw = yaw
    }

    /** Advance by a step of the simulation. */
    public step(dt: number, intent: PlayerIntent, ground: Ground): void {
        const sin = Math.sin(intent.viewYaw)
        const cos = Math.cos(intent.viewYaw)
        // The heading is (sin, -cos) and its right (cos, sin).
        const input = this.#input
        input.directionX = sin * intent.forward + cos * intent.right
        input.directionY = -cos * intent.forward + sin * intent.right
        input.run = intent.run
        input.jump = intent.jump
        if(this.flying) this.#fly(dt, intent, ground)
        else this.body.step(dt, input, ground)
        this.previousYaw = this.yaw
        if(Math.hypot(input.directionX, input.directionY) > 0.1){
            const target = Math.atan2(input.directionX, -input.directionY)
            const turn = wrap(target - this.yaw)
            const most = TURN_SPEED * dt
            this.yaw = wrap(this.yaw + Math.max(-most, Math.min(most, turn)))
        }
    }


    readonly #input: CharacterInput = { directionX: 0, directionY: 0, run: false, jump: false }

    /** Move the body as a flight does, keeping it above the ground. */
    #fly(dt: number, intent: PlayerIntent, ground: Ground): void {
        const { body } = this
        const { position, previous, velocity } = body
        const speed = FLY_SPEED * (intent.run ? FLY_BOOST : 1)
        const climb = (intent.jump ? 1 : 0) - (intent.descend ? 1 : 0)
        previous.copyFrom(position)
        position.x += this.#input.directionX * speed * dt
        position.y += this.#input.directionY * speed * dt
        const floor = body.support(ground, position.x, position.y) + FLY_CLEARANCE
        position.z = Math.max(position.z + climb * speed * dt, floor)
        body.grounded = false
        body.climbing = false
        body.swimming = false
        // Once the flight ends, the body falls from rest.
        velocity.set(0, 0, 0)
    }
}

/** An angle brought into -π to π. */
export function wrap(angle: number): number {
    const turn = 2 * Math.PI
    return angle - turn * Math.round(angle / turn)
}
