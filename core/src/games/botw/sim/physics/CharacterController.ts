import { Vec3 } from "../../../../engine/math"

/** What the character stands on: the height of the ground at a point. */
export interface Ground {
    heightAt(x: number, y: number): number

    /** The height of the surface of the water, wherever the ground is under it. Dry ground leaves it out. */
    readonly waterLevel?: number

    /**
     * Push a body standing at `position` out of the solid objects around it, sideways.
     *
     * @returns Was it moved? A ground with nothing solid on it leaves this out.
     */
    collide?(position: Vec3, radius: number): boolean
}

/** What drives the character for a step. */
export interface CharacterInput {
    /** The direction to walk in, in the world, no longer than 1: its length is how hard the stick pushes. */
    directionX: number
    directionY: number

    /** Is the run held? */
    run: boolean

    /** Is the jump held? A jump starts when it goes from released to held. */
    jump: boolean
}

/** The radius of the capsule, in metres. */
export const RADIUS = 0.35

/** The height of the capsule, in metres. */
export const HEIGHT = 1.8

/** Speeds, in metres per second, and how fast the horizontal speed changes, in metres per second squared. */
export const WALK_SPEED = 4.2
export const RUN_SPEED = 7.5
const GROUND_ACCEL = 45
const AIR_ACCEL = 10
const SLIDE_SPEED = 6

/** The fall: gravity and the fastest speed of a fall, in metres per second (squared). */
export const GRAVITY = 22
const TERMINAL_SPEED = 60

/** The speed given to a jump, in metres per second: a jump of a metre and a half. */
export const JUMP_SPEED = 8.5

/** How long after leaving the ground a jump still works, and how long before landing one is remembered. */
export const COYOTE_TIME = 0.1
export const JUMP_BUFFER = 0.1

/** The slope (rise over a metre) that slows the walk down, and the one that cannot be walked up. */
export const SLOW_SLOPE = 0.7
export const MAX_SLOPE = 1.19

/**
 * How much the ground may rise before the feet in a move, besides the slope: the height of a stair. Steeper
 * ground than {@link MAX_SLOPE} is not climbed all the same, as it makes the character slide back.
 */
const STEP_UP = 0.4

/** How far the feet are pulled down to a ground that falls away, so a descent does not turn into hops. */
const SNAP_DOWN = 0.25

/** The walk is slowed in water, where the ground is under its surface. */
const WADE_SPEED = 0.6

/**
 * Swimming: where the feet float, under the surface of the water, how fast the character swims and sprints,
 * in metres per second, how fast its speed changes, and how long a full gauge of stamina lasts sprinting.
 */
export const FLOAT_DEPTH = -1.3
export const SWIM_SPEED = 2.4
export const SWIM_SPRINT_SPEED = 4.2
const SWIM_ACCEL = 8
export const SWIM_SPRINT_SECONDS = 5

/** How fast the water brings the feet back to their floating depth, per second, and its fastest pull. */
const BUOYANCY = 5
const BUOYANCY_SPEED = 3

/**
 * Climbing: how fast the character goes up a steep face, in metres per second along the ground, the steepest
 * face it can hold on to (rise over a metre), and how long a full gauge of stamina lasts on the wall.
 */
export const CLIMB_SPEED = 2
export const CLIMB_SLOPE = 6
export const CLIMB_SECONDS = 7

/** How fast the stamina comes back when standing, per second, and how much is needed to take hold. */
export const STAMINA_RECOVERY = 0.4
export const ATTACH_MIN = 0.15

/** How much of the jump a jump off a wall has, and how fast it pushes away from it, in metres per second. */
const JUMP_OFF = 0.7
const PUSH_OFF = 3

/** The farthest a character moves in one go, so a fast fall never skips over a thin ground. */
const MAX_MOVE = 0.25

/** How little the feet are above the ground and still stand on it. */
const CONTACT = 0.001

/**
 * A walking character: a capsule that stands on the ground, walks over it, jumps and falls.
 *
 * @remarks
 * It collides with a heightfield. A step goes through the gravity, the jump, the steering, then the move cut
 * into short moves, each one slid along the ground: a move that climbs too steeply is refused, and tried
 * along each axis alone, so a character running into a cliff slides along it. The ground under the capsule is
 * the highest of the points of its rim, so it does not sink into a slope.
 *
 * It is deterministic: the same inputs over the same steps give the same positions.
 */
export class CharacterController {

    /** The feet. `z` up. */
    public readonly position = new Vec3()

    /** Where the feet were before the last step, to draw between. */
    public readonly previous = new Vec3()

    /** The speed, in metres per second. */
    public readonly velocity = new Vec3()

    /** Are the feet on the ground? */
    public grounded = false

    /** The slope of the ground at the feet, rise over a metre. */
    public slope = 0

    /** How fast the last landing was, in metres per second, 0 when the last step did not land. */
    public impact = 0

    /** Is the ground too steep to stand on, so the character slides? */
    public sliding = false

    /** Is the character holding on to a steep face, climbing it? */
    public climbing = false

    /** The strength left to climb, from 0 to 1. It drains on a wall and comes back on the ground. */
    public stamina = 1

    /** Is the character swimming, floating in water too deep to stand in? */
    public swimming = false


    /** Put the character somewhere, standing, with no speed. */
    public teleport(x: number, y: number, z: number): void {
        this.position.set(x, y, z)
        this.previous.set(x, y, z)
        this.velocity.set(0, 0, 0)
        this.grounded = false
        this.climbing = false
        this.swimming = false
        this.#coyote = 0
        this.#buffer = 0
    }

    /** The height of what stands under the capsule at a point: the highest ground under its rim. */
    public support(ground: Ground, x: number, y: number): number {
        return Math.max(
            ground.heightAt(x, y),
            ground.heightAt(x + RADIUS, y),
            ground.heightAt(x - RADIUS, y),
            ground.heightAt(x, y + RADIUS),
            ground.heightAt(x, y - RADIUS),
        )
    }

    /**
     * Advance by a step.
     *
     * @param dt - The duration of the step, in seconds: a short fixed one.
     */
    public step(dt: number, input: CharacterInput, ground: Ground): void {
        this.previous.copyFrom(this.position)
        this.impact = 0
        if(input.jump && !this.#jumpHeld) this.#buffer = JUMP_BUFFER
        this.#jumpHeld = input.jump
        this.#buffer = Math.max(0, this.#buffer - dt)
        this.#coyote = this.grounded ? COYOTE_TIME : Math.max(0, this.#coyote - dt)

        this.#slopeAt(ground)
        this.#float(ground)
        this.#hold(dt, input)
        if(this.climbing) this.#climb(input)
        else this.#steer(dt, input, ground)
        this.#fall(dt)

        const { position, velocity } = this
        const distance = Math.hypot(velocity.x, velocity.y, velocity.z) * dt
        const moves = Math.max(1, Math.ceil(distance / MAX_MOVE))
        const share = dt / moves
        for(let i = 0; i < moves; i++){
            this.#moveAcross(velocity.x * share, velocity.y * share, ground)
            // Solid objects push it back out, and what is left of its speed slides along them.
            this.#beforePushX = position.x
            this.#beforePushY = position.y
            if(ground.collide?.(position, RADIUS)) this.#slideAlong()
            position.z += velocity.z * share
            this.#settle(ground)
        }
        this.#slopeAt(ground)
    }


    #coyote = 0
    #buffer = 0
    #jumpHeld = false
    #gradientX = 0
    #gradientY = 0
    #beforePushX = 0
    #beforePushY = 0
    #floatAt = -Infinity
    #wadeUnder = -Infinity

    /** Measure how the ground tilts under the feet. */
    #slopeAt(ground: Ground): void {
        const { x, y } = this.position
        const d = 0.25
        this.#gradientX = (ground.heightAt(x + d, y) - ground.heightAt(x - d, y)) / (2 * d)
        this.#gradientY = (ground.heightAt(x, y + d) - ground.heightAt(x, y - d)) / (2 * d)
        this.slope = Math.hypot(this.#gradientX, this.#gradientY)
        this.sliding = this.grounded && this.slope > MAX_SLOPE && !this.climbing
    }

    /** Start or stop swimming: the feet are down in water deeper than they float in. */
    #float(ground: Ground): void {
        const { position } = this
        const water = ground.waterLevel
        this.#floatAt = water === undefined ? -Infinity : water + FLOAT_DEPTH
        this.#wadeUnder = water ?? -Infinity
        this.swimming = !this.climbing
            && this.support(ground, position.x, position.y) < this.#floatAt
            && position.z <= this.#floatAt + CONTACT
    }

    /** Take hold of a steep face the input pushes into, or let go of it, and spend or regain stamina. */
    #hold(dt: number, input: CharacterInput): void {
        const length = Math.hypot(input.directionX, input.directionY)
        if(this.climbing){
            // Out of strength, or the face has eased into ground to walk on.
            if(this.stamina <= 0 || this.slope <= SLOW_SLOPE){
                this.climbing = false
                this.velocity.z = Math.min(0, this.velocity.z)
            }
        } else if(this.grounded && this.slope > MAX_SLOPE && this.stamina > ATTACH_MIN && length > 0){
            const toward = (input.directionX * this.#gradientX + input.directionY * this.#gradientY)
                / (length * this.slope)
            if(toward > 0.3) this.climbing = true
        }
        if(this.climbing){
            this.sliding = false
            this.stamina = Math.max(0, this.stamina - dt / CLIMB_SECONDS * (length > 0 ? 1 : 0.3))
        } else if(this.swimming){
            if(input.run && length > 0) this.stamina = Math.max(0, this.stamina - dt / SWIM_SPRINT_SECONDS)
        } else if(this.grounded && !this.sliding){
            this.stamina = Math.min(1, this.stamina + dt * STAMINA_RECOVERY)
        }
    }

    /** Move along a steep face: up and down it, or across it. */
    #climb(input: CharacterInput): void {
        const { velocity } = this
        const upX = this.#gradientX / this.slope
        const upY = this.#gradientY / this.slope
        const along = input.directionX * upX + input.directionY * upY
        const across = -input.directionX * upY + input.directionY * upX
        const length = Math.hypot(input.directionX, input.directionY)
        const scale = length > 1 ? 1 / length : 1
        velocity.x = (upX * along - upY * across) * scale * CLIMB_SPEED
        velocity.y = (upY * along + upX * across) * scale * CLIMB_SPEED
        velocity.z = this.slope * along * scale * CLIMB_SPEED
    }

    /** Turn the wish of the input into the horizontal speed. */
    #steer(dt: number, input: CharacterInput, ground: Ground): void {
        const { velocity } = this
        let speed = input.run ? RUN_SPEED : WALK_SPEED
        if(this.swimming){
            speed = input.run && this.stamina > 0 ? SWIM_SPRINT_SPEED : SWIM_SPEED
        } else if(this.grounded){
            const climb = clamp01((this.slope - SLOW_SLOPE) / (MAX_SLOPE - SLOW_SLOPE))
            speed *= 1 - 0.6 * climb
            if(this.support(ground, this.position.x, this.position.y) < this.#wadeUnder) speed *= WADE_SPEED
        }
        const length = Math.hypot(input.directionX, input.directionY)
        const strength = Math.min(1, length)
        let wantX = length > 0 ? input.directionX / length * strength * speed : 0
        let wantY = length > 0 ? input.directionY / length * strength * speed : 0
        if(this.sliding){
            // Up the steep ground is refused: only what goes along or down it is kept.
            const down = this.slope
            const downX = -this.#gradientX / down
            const downY = -this.#gradientY / down
            const along = wantX * downX + wantY * downY
            if(along < 0){
                wantX -= along * downX
                wantY -= along * downY
            }
            wantX += downX * SLIDE_SPEED
            wantY += downY * SLIDE_SPEED
        }
        const accel = (this.swimming ? SWIM_ACCEL : this.grounded ? GROUND_ACCEL : AIR_ACCEL) * dt
        const dx = wantX - velocity.x
        const dy = wantY - velocity.y
        const gap = Math.hypot(dx, dy)
        if(gap <= accel){
            velocity.x = wantX
            velocity.y = wantY
        } else {
            velocity.x += dx / gap * accel
            velocity.y += dy / gap * accel
        }
    }

    /** The jump and the gravity. */
    #fall(dt: number): void {
        const { velocity } = this
        if(this.swimming){
            // No jump from the water: it carries the feet back to their depth.
            const pull = (this.#floatAt - this.position.z) * BUOYANCY
            velocity.z = Math.max(-BUOYANCY_SPEED, Math.min(BUOYANCY_SPEED, pull))
            this.#buffer = 0
            return
        }
        if(this.climbing){
            if(this.#buffer > 0){
                // A jump off the wall: up, and away from it.
                const away = this.slope > 0 ? -PUSH_OFF / this.slope : 0
                velocity.x = this.#gradientX * away
                velocity.y = this.#gradientY * away
                velocity.z = JUMP_SPEED * JUMP_OFF
                this.climbing = false
                this.grounded = false
                this.#buffer = 0
                this.#coyote = 0
            }
            return
        }
        if(this.#buffer > 0 && (this.grounded || this.#coyote > 0) && !this.sliding){
            velocity.z = JUMP_SPEED
            this.grounded = false
            this.#coyote = 0
            this.#buffer = 0
        }
        if(!this.grounded) velocity.z = Math.max(-TERMINAL_SPEED, velocity.z - GRAVITY * dt)
    }

    /** Move along the ground, sliding along what is too steep or too deep. */
    #moveAcross(dx: number, dy: number, ground: Ground): void {
        if(dx === 0 && dy === 0) return
        const { position, velocity } = this
        if(this.#canGo(position.x + dx, position.y + dy, ground)){
            position.x += dx
            position.y += dy
        } else if(dx !== 0 && this.#canGo(position.x + dx, position.y, ground)){
            position.x += dx
            velocity.y = 0
        } else if(dy !== 0 && this.#canGo(position.x, position.y + dy, ground)){
            position.y += dy
            velocity.x = 0
        } else {
            velocity.x = 0
            velocity.y = 0
        }
    }

    /** After being pushed out of an object, take away the speed that was going into it. */
    #slideAlong(): void {
        const { position, velocity } = this
        // The push moved the body by the way out: the speed along it, if it goes inward, is dropped.
        const ox = position.x - this.#beforePushX
        const oy = position.y - this.#beforePushY
        const length = Math.hypot(ox, oy)
        if(length === 0) return
        const inward = (velocity.x * ox + velocity.y * oy) / length
        if(inward < 0){
            velocity.x -= inward * ox / length
            velocity.y -= inward * oy / length
        }
    }

    /** Can the feet go to a point: not into a wall of ground? */
    #canGo(x: number, y: number, ground: Ground): boolean {
        const { position } = this
        const support = this.support(ground, x, y)
        const run = Math.hypot(x - position.x, y - position.y)
        return support - position.z <= STEP_UP + (this.climbing ? CLIMB_SLOPE : MAX_SLOPE) * run
    }

    /** Put the feet on the ground if they are in it, or keep them on it going downhill. */
    #settle(ground: Ground): void {
        const { position, velocity } = this
        const support = this.support(ground, position.x, position.y)
        const gap = position.z - support
        if(this.climbing){
            // On a wall the feet follow the face.
            position.z = support
            this.grounded = true
        } else if(gap <= CONTACT){
            position.z = support
            if(velocity.z < 0 && !this.climbing){
                this.impact = Math.max(this.impact, -velocity.z)
                velocity.z = 0
            }
            this.grounded = true
        } else if(this.grounded && velocity.z <= 0 && gap < SNAP_DOWN){
            position.z = support
            velocity.z = 0
        } else {
            this.grounded = false
        }
    }
}

function clamp01(value: number): number {
    return Math.min(1, Math.max(0, value))
}
