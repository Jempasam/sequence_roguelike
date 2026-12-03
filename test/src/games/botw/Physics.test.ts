import { describe, expect, test } from "vitest"
import {
    CharacterController, CLIMB_SPEED, FixedStepper, FIXED_STEP, FLOAT_DEPTH, GRAVITY, JUMP_SPEED, MAX_SLOPE,
    RADIUS, RUN_SPEED, SWIM_SPEED, SWIM_SPRINT_SECONDS, SWIM_SPRINT_SPEED, WALK_SPEED,
} from "@game/core-src/games/botw/sim/physics"
import type { CharacterInput, Ground } from "@game/core-src/games/botw/sim/physics"
import { FLY_BOOST, FLY_SPEED, Player, wrap } from "@game/core-src/games/botw/sim/player/Player"
import type { PlayerIntent } from "@game/core-src/games/botw/sim/player/Player"

// --- Fixture builders ---

const flat: Ground = { heightAt: () => 0 }

/** A ground rising toward +x by `rise` metres a metre. */
function ramp(rise: number): Ground {
    return { heightAt: x => rise * x }
}

/** A flat ground that is a cliff, a high plateau, from x = 10 on. */
const cliff: Ground = { heightAt: x => (x < 10 ? 0 : 20) }

function wish(overrides: Partial<PlayerIntent>): PlayerIntent {
    return { forward: 0, right: 0, viewYaw: 0, run: false, jump: false, descend: false, ...overrides }
}

function input(overrides: Partial<CharacterInput> = {}): CharacterInput {
    return { directionX: 0, directionY: 0, run: false, jump: false, ...overrides }
}

/** A character placed on a ground and settled on it. */
function standing(ground: Ground, x = 0, y = 0): CharacterController {
    const body = new CharacterController()
    body.teleport(x, y, ground.heightAt(x, y) + 2)
    for(let i = 0; i < 120; i++) body.step(FIXED_STEP, input(), ground)
    return body
}

function run(body: CharacterController, steps: number, wish: CharacterInput, ground: Ground): void {
    for(let i = 0; i < steps; i++) body.step(FIXED_STEP, wish, ground)
}

function stepPlayer(player: Player, steps: number, intent: PlayerIntent, ground: Ground): void {
    for(let i = 0; i < steps; i++) player.step(FIXED_STEP, intent, ground)
}

// --- Tests ---

describe("FixedStepper", () => {
    test("a frame of two steps and a half → two steps, and half a step of rest", () => {
        const stepper = new FixedStepper(0.01, 5)
        let count = 0
        const alpha = stepper.advance(0.025, () => count++)
        expect(count).toBe(2)
        expect(alpha).toBeCloseTo(0.5, 6)
    })

    test("the rest of a frame → joins the next", () => {
        const stepper = new FixedStepper(0.25, 5)
        let count = 0
        stepper.advance(0.375, () => count++)
        stepper.advance(0.375, () => count++)
        expect(count).toBe(3)
    })

    test("a frame far too long → capped, and its debt dropped", () => {
        const stepper = new FixedStepper(0.01, 5)
        let count = 0
        const alpha = stepper.advance(10, () => count++)
        expect(count).toBe(5)
        expect(alpha).toBe(0)
        stepper.advance(0.01, () => count++)
        expect(count).toBe(6)
    })

    test("a step that is not positive → refused", () => {
        expect(() => new FixedStepper(0)).toThrow()
        expect(() => new FixedStepper(0.01, 0)).toThrow()
    })
})

describe("CharacterController falling", () => {
    test("dropped over flat ground → lands on it, grounded, at rest", () => {
        const body = standing(flat)
        expect(body.position.z).toBe(0)
        expect(body.grounded).toBe(true)
        expect(body.velocity.z).toBe(0)
    })

    test("a fall → reports how fast it landed", () => {
        const body = new CharacterController()
        body.teleport(0, 0, 10)
        let landed = 0
        for(let i = 0; i < 120; i++){
            body.step(FIXED_STEP, input(), flat)
            landed = Math.max(landed, body.impact)
        }
        expect(landed).toBeCloseTo(Math.sqrt(2 * GRAVITY * 10), 0)
    })

    test("a very fast fall → never goes through a thin ground", () => {
        const body = new CharacterController()
        body.teleport(0, 0, 500)
        run(body, 600, input(), flat)
        expect(body.position.z).toBeGreaterThanOrEqual(0)
        expect(body.grounded).toBe(true)
    })

    test("a fall from any height at any frame step → never ends under the ground", () => {
        for(const dt of [1 / 240, 1 / 60, 1 / 30]){
            const body = new CharacterController()
            body.teleport(3, 4, 80)
            for(let i = 0; i < 3000; i++) body.step(dt, input(), ramp(0.3))
            expect(body.position.z).toBeGreaterThanOrEqual(0.3 * body.position.x - 1e-9)
        }
    })
})

describe("CharacterController walking", () => {
    test("walking → reaches the walking speed, and no more", () => {
        const body = standing(flat)
        run(body, 60, input({ directionX: 1 }), flat)
        expect(body.velocity.x).toBeCloseTo(WALK_SPEED, 5)
    })

    test("running → reaches the running speed", () => {
        const body = standing(flat)
        run(body, 60, input({ directionX: 1, run: true }), flat)
        expect(body.velocity.x).toBeCloseTo(RUN_SPEED, 5)
    })

    test("a half-pushed stick → half the speed", () => {
        const body = standing(flat)
        run(body, 60, input({ directionX: 0.5 }), flat)
        expect(body.velocity.x).toBeCloseTo(WALK_SPEED / 2, 5)
    })

    test("a diagonal → no faster than a straight line", () => {
        const body = standing(flat)
        run(body, 60, input({ directionX: 1, directionY: 1 }), flat)
        expect(Math.hypot(body.velocity.x, body.velocity.y)).toBeCloseTo(WALK_SPEED, 5)
    })

    test("the stick released → stops", () => {
        const body = standing(flat)
        run(body, 60, input({ directionX: 1 }), flat)
        run(body, 30, input(), flat)
        expect(body.velocity.x).toBe(0)
    })

    test("the same steps twice → the same position, to the last digit", () => {
        const a = standing(flat)
        const b = standing(flat)
        run(a, 200, input({ directionX: 0.7, directionY: -0.3, run: true }), ramp(0.1))
        run(b, 200, input({ directionX: 0.7, directionY: -0.3, run: true }), ramp(0.1))
        expect(a.position.equals(b.position)).toBe(true)
    })
})

describe("CharacterController slopes", () => {
    test("a gentle slope up → walked, slower than on the flat", () => {
        const ground = ramp(0.8)
        const body = standing(ground)
        run(body, 120, input({ directionX: 1 }), ground)
        expect(body.position.x).toBeGreaterThan(2)
        expect(body.velocity.x).toBeLessThan(WALK_SPEED)
        expect(body.grounded).toBe(true)
    })

    test("a slope too steep → not stood on: the character slides down it", () => {
        // High enough over the sea that the foot of the ramp is far.
        const ground: Ground = { heightAt: x => (MAX_SLOPE + 0.5) * x + 500 }
        const body = standing(ground, 5, 0)
        const start = body.position.x
        run(body, 60, input(), ground)
        expect(body.sliding).toBe(true)
        expect(body.position.x).toBeLessThan(start - 1)
    })

    test("a slope down → followed, with no hop", () => {
        const ground = ramp(-0.5)
        const body = standing(ground)
        let airborne = 0
        for(let i = 0; i < 120; i++){
            body.step(FIXED_STEP, input({ directionX: 1 }), ground)
            if(!body.grounded) airborne++
        }
        expect(airborne).toBe(0)
    })

    test("a cliff → blocks the way, and the character slides along it", () => {
        const body = standing(cliff, 5, 0)
        run(body, 240, input({ directionX: 1, directionY: 1 }), cliff)
        expect(body.position.x).toBeLessThan(10)
        expect(body.position.y).toBeGreaterThan(3)
        expect(body.position.z).toBe(0)
    })

    test("a small step → climbed without a jump", () => {
        const stair: Ground = { heightAt: x => (x < 10 ? 0 : 0.2) }
        const body = standing(stair, 8, 0)
        run(body, 120, input({ directionX: 1 }), stair)
        expect(body.position.x).toBeGreaterThan(10.5)
    })
})

describe("CharacterController climbing", () => {
    const wall = ramp(2)

    test("pushing into a steep face → takes hold and climbs it, spending stamina", () => {
        const body = standing(wall, 5, 0)
        const start = body.position.z
        run(body, 60, input({ directionX: 1 }), wall)
        expect(body.climbing).toBe(true)
        expect(body.position.z).toBeGreaterThan(start + 2)
        expect(body.stamina).toBeLessThan(0.9)
    })

    test("the climb → follows the face, feet on it", () => {
        const body = standing(wall, 5, 0)
        run(body, 90, input({ directionX: 1 }), wall)
        expect(body.position.z).toBeGreaterThanOrEqual(wall.heightAt(body.position.x, 0) - 1e-9)
        expect(body.position.z - wall.heightAt(body.position.x, 0)).toBeLessThan(2 * RADIUS * 2 + 0.01)
    })

    test("the climb → at the speed of climbing along the ground, not faster", () => {
        const body = standing(wall, 5, 0)
        run(body, 30, input({ directionX: 1 }), wall)
        const before = body.position.x
        run(body, 60, input({ directionX: 1 }), wall)
        expect(body.position.x - before).toBeCloseTo(CLIMB_SPEED, 0)
    })

    test("pushing on a flat ground, or on an easy slope → never climbs", () => {
        const body = standing(flat)
        run(body, 60, input({ directionX: 1 }), flat)
        expect(body.climbing).toBe(false)
        const gentle = ramp(0.6)
        const walker = standing(gentle)
        run(walker, 60, input({ directionX: 1 }), gentle)
        expect(walker.climbing).toBe(false)
    })

    test("pushing along the face, or away from it → does not take hold", () => {
        const body = standing(wall, 5, 0)
        run(body, 10, input({ directionY: 1 }), wall)
        expect(body.climbing).toBe(false)
        run(body, 10, input({ directionX: -1 }), wall)
        expect(body.climbing).toBe(false)
    })

    test("hanging still → drains slower than climbing", () => {
        const a = standing(wall, 5, 0)
        const b = standing(wall, 5, 0)
        run(a, 30, input({ directionX: 1 }), wall)
        run(b, 30, input({ directionX: 1 }), wall)
        const hangA = a.stamina
        const hangB = b.stamina
        run(a, 60, input(), wall)
        run(b, 60, input({ directionX: 1 }), wall)
        expect(hangA - a.stamina).toBeLessThan(hangB - b.stamina)
        expect(a.climbing).toBe(true)
    })

    test("the stamina run out → lets go, and the character slides down", () => {
        const body = standing(wall, 5, 0)
        let top = 0
        for(let i = 0; i < 60 * 12; i++){
            body.step(FIXED_STEP, input({ directionX: 1 }), wall)
            top = Math.max(top, body.position.z)
        }
        expect(body.climbing).toBe(false)
        expect(body.stamina).toBeLessThan(0.15)
        expect(body.position.z).toBeLessThan(top - 1)
    })

    test("the stamina → comes back on gentle ground", () => {
        const ground: Ground = { heightAt: x => Math.min(20, 2 * Math.max(0, x)) }
        const body = standing(ground, -3, 0)
        run(body, 150, input({ directionX: 1 }), ground)
        expect(body.climbing).toBe(true)
        expect(body.stamina).toBeLessThan(0.8)
        // Back down the face to the flat, and rest.
        run(body, 60 * 4, input({ directionX: -1 }), ground)
        expect(body.climbing).toBe(false)
        run(body, 60 * 6, input(), ground)
        expect(body.stamina).toBe(1)
    })

    test("a jump on the wall → lets go, up and away from it", () => {
        const body = standing(wall, 5, 0)
        run(body, 30, input({ directionX: 1 }), wall)
        body.step(FIXED_STEP, input({ directionX: 1, jump: true }), wall)
        expect(body.climbing).toBe(false)
        expect(body.velocity.z).toBeGreaterThan(0)
        expect(body.velocity.x).toBeLessThan(0)
    })

    test("a face too sheer to hold → not climbed", () => {
        const sheer: Ground = { heightAt: x => (x < 10 ? 0 : 20) }
        const body = standing(sheer, 8, 0)
        run(body, 120, input({ directionX: 1 }), sheer)
        expect(body.climbing).toBe(false)
        expect(body.position.x).toBeLessThan(10)
    })

    test("reaching the top → walks on over the edge, not thrown off it", () => {
        const ground: Ground = { heightAt: x => Math.min(20, 2 * Math.max(0, x)) }
        const body = standing(ground, -3, 0)
        run(body, 60 * 7, input({ directionX: 1 }), ground)
        expect(body.climbing).toBe(false)
        expect(body.grounded).toBe(true)
        expect(body.position.z).toBeCloseTo(20, 1)
        expect(body.position.x).toBeGreaterThan(10)
    })
})

describe("CharacterController water", () => {
    const sea: Ground = { heightAt: x => (x < 10 ? 0 : -5), waterLevel: 0 }

    test("a ground under the surface but no water → walked on, not swum in", () => {
        const dry: Ground = { heightAt: () => -5 }
        const body = standing(dry)
        run(body, 60, input({ directionX: 1 }), dry)
        expect(body.swimming).toBe(false)
        expect(body.velocity.x).toBeCloseTo(WALK_SPEED, 1)
    })

    test("deep water → swum in, the feet floating under the surface", () => {
        const body = standing(sea, 5, 0)
        run(body, 300, input({ directionX: 1 }), sea)
        expect(body.position.x).toBeGreaterThan(12)
        expect(body.swimming).toBe(true)
        expect(body.position.z).toBeCloseTo(FLOAT_DEPTH, 1)
    })

    test("a swim → slower than a walk", () => {
        const body = standing(sea, 15, 0)
        run(body, 240, input({ directionX: 1 }), sea)
        expect(body.velocity.x).toBeCloseTo(SWIM_SPEED, 1)
        expect(SWIM_SPEED).toBeLessThan(WALK_SPEED)
    })

    test("a sprint in water → spends stamina, then falls back to a swim", () => {
        const body = standing(sea, 15, 0)
        run(body, 60, input({ directionX: 1, run: true }), sea)
        expect(body.velocity.x).toBeCloseTo(SWIM_SPRINT_SPEED, 1)
        expect(body.stamina).toBeLessThan(1)
        run(body, 60 * (SWIM_SPRINT_SECONDS + 1), input({ directionX: 1, run: true }), sea)
        expect(body.stamina).toBe(0)
        expect(body.velocity.x).toBeCloseTo(SWIM_SPEED, 1)
    })

    test("a jump in water → stays afloat", () => {
        const body = standing(sea, 15, 0)
        run(body, 120, input({ jump: true }), sea)
        expect(body.swimming).toBe(true)
        expect(body.position.z).toBeCloseTo(FLOAT_DEPTH, 1)
    })

    test("a fall into deep water → floats back up", () => {
        const body = new CharacterController()
        body.teleport(15, 0, 10)
        run(body, 300, input(), sea)
        expect(body.swimming).toBe(true)
        expect(body.position.z).toBeCloseTo(FLOAT_DEPTH, 1)
    })

    /** A sea deepening toward +x from a shore at x = 10, `rise` metres a metre, down to 5 metres. */
    function shore(rise: number): Ground {
        return { heightAt: x => Math.max(-5, Math.min(0, (10 - x) * rise)), waterLevel: 0 }
    }

    test("a swim to a beach → stands up and walks out", () => {
        const beach = shore(0.3)
        const body = standing(beach, 40, 0)
        expect(body.swimming).toBe(true)
        run(body, 60 * 20, input({ directionX: -1 }), beach)
        expect(body.swimming).toBe(false)
        expect(body.grounded).toBe(true)
        expect(body.position.x).toBeLessThan(9)
    })

    test("a swim to a steep bank → climbs out onto it", () => {
        const bank = shore(3)
        const body = standing(bank, 15, 0)
        run(body, 60 * 10, input({ directionX: -1 }), bank)
        expect(body.swimming).toBe(false)
        expect(body.position.z).toBeCloseTo(0, 1)
        expect(body.position.x).toBeLessThan(9.5)
    })
})

describe("CharacterController jumping", () => {
    test("a jump → rises as high as its speed says, then lands", () => {
        const body = standing(flat)
        let top = 0
        body.step(FIXED_STEP, input({ jump: true }), flat)
        for(let i = 0; i < 120; i++){
            body.step(FIXED_STEP, input({ jump: true }), flat)
            top = Math.max(top, body.position.z)
        }
        // The ideal height, less the half step the integration loses.
        const ideal = JUMP_SPEED ** 2 / (2 * GRAVITY)
        expect(top).toBeGreaterThan(ideal - 0.1)
        expect(top).toBeLessThanOrEqual(ideal)
        expect(body.grounded).toBe(true)
    })

    test("the jump held → one jump, not a hop at each landing", () => {
        const body = standing(flat)
        let jumps = 0
        let wasGrounded = true
        for(let i = 0; i < 300; i++){
            body.step(FIXED_STEP, input({ jump: true }), flat)
            if(wasGrounded && !body.grounded) jumps++
            wasGrounded = body.grounded
        }
        expect(jumps).toBe(1)
    })

    test("a jump pressed a moment before landing → is remembered", () => {
        const body = new CharacterController()
        body.teleport(0, 0, 0.5)
        let jumped = false
        for(let i = 0; i < 60; i++){
            body.step(FIXED_STEP, input({ jump: i >= 8 && i < 12 }), flat)
            if(body.velocity.z > 0 && i > 10) jumped = true
        }
        expect(jumped).toBe(true)
    })

    test("a jump just after walking off an edge → still works, for a short time", () => {
        const ledge: Ground = { heightAt: x => (x < 5 ? 0 : -1) }
        const body = standing(ledge, 4, 0)
        let rose = false
        for(let i = 0; i < 40; i++){
            body.step(FIXED_STEP, input({ directionX: 1, jump: i === 12 }), ledge)
            if(i > 12 && body.velocity.z > 0) rose = true
        }
        expect(body.position.x).toBeGreaterThan(5)
        expect(rose).toBe(true)
    })

    test("a jump long after leaving the ground → does nothing", () => {
        const body = new CharacterController()
        body.teleport(0, 0, 50)
        body.step(FIXED_STEP, input(), flat)
        for(let i = 0; i < 20; i++) body.step(FIXED_STEP, input({ jump: i === 10 }), flat)
        expect(body.velocity.z).toBeLessThan(0)
    })
})

describe("Player", () => {
    test("the view facing north, forward → walks toward -y", () => {
        const player = new Player()
        player.place(0, 0, 0, 0)
        for(let i = 0; i < 60; i++) {
            player.step(FIXED_STEP, wish({ forward: 1, right: 0 }), flat)
        }
        expect(player.body.position.y).toBeLessThan(-1)
        expect(player.body.position.x).toBeCloseTo(0, 6)
    })

    test("the view facing east, forward → walks toward +x", () => {
        const player = new Player()
        player.place(0, 0, 0, 0)
        for(let i = 0; i < 60; i++) {
            player.step(FIXED_STEP, wish({ forward: 1, viewYaw: Math.PI / 2 }), flat)
        }
        expect(player.body.position.x).toBeGreaterThan(1)
        expect(player.body.position.y).toBeCloseTo(0, 6)
    })

    test("walking right → comes to face right, by the short way", () => {
        const player = new Player()
        player.place(0, 0, 0, 0)
        for(let i = 0; i < 60; i++) {
            player.step(FIXED_STEP, wish({ forward: 0, right: 1 }), flat)
        }
        expect(player.yaw).toBeCloseTo(Math.PI / 2, 6)
    })

    test("walking back from the other side of the circle → turns through the short arc", () => {
        const player = new Player()
        player.place(0, 0, 0, 3)
        player.step(FIXED_STEP, wish({ right: -1 }), flat)
        // From 3 radians to facing west, -π/2, the short way is up through π: a small turn, not -4.5 radians.
        expect(Math.abs(wrap(player.yaw - 3))).toBeLessThan(0.3)
        expect(wrap(player.yaw - 3)).toBeGreaterThan(0)
    })

    test("flying forward a second → goes far, at the speed of the flight, and does not fall", () => {
        const player = new Player()
        player.place(0, 0, 20, 0)
        player.flying = true
        stepPlayer(player, 60, wish({ forward: 1 }), flat)
        expect(player.body.position.y).toBeCloseTo(-FLY_SPEED, 0)
        expect(player.body.position.z).toBe(20)
    })

    test("flying with the run held → faster still", () => {
        const player = new Player()
        player.place(0, 0, 20, 0)
        player.flying = true
        stepPlayer(player, 60, wish({ forward: 1, run: true }), flat)
        expect(player.body.position.y).toBeCloseTo(-FLY_SPEED * FLY_BOOST, 0)
    })

    test("flying up, then down past the ground → rises, then stops above it", () => {
        const player = new Player()
        player.place(0, 0, 0, 0)
        player.flying = true
        stepPlayer(player, 30, wish({ jump: true }), flat)
        expect(player.body.position.z).toBeGreaterThan(10)
        stepPlayer(player, 120, wish({ descend: true }), flat)
        expect(player.body.position.z).toBeGreaterThan(0)
        expect(player.body.position.z).toBeLessThan(1)
    })

    test("the flight ended in the air → falls back to the ground", () => {
        const player = new Player()
        player.place(0, 0, 30, 0)
        player.flying = true
        stepPlayer(player, 10, wish({}), flat)
        player.flying = false
        stepPlayer(player, 300, wish({}), flat)
        expect(player.body.grounded).toBe(true)
        expect(player.body.position.z).toBe(0)
    })

    test("no wish → keeps its facing", () => {
        const player = new Player()
        player.place(0, 0, 0, 1.2)
        player.step(FIXED_STEP, wish({ forward: 0, right: 0 }), flat)
        expect(player.yaw).toBe(1.2)
    })
})

describe("wrap", () => {
    test("angles → brought into -π to π", () => {
        expect(wrap(0)).toBe(0)
        expect(wrap(2 * Math.PI + 0.5)).toBeCloseTo(0.5, 9)
        expect(wrap(-2 * Math.PI - 0.5)).toBeCloseTo(-0.5, 9)
        expect(Math.abs(wrap(Math.PI * 3))).toBeCloseTo(Math.PI, 9)
    })
})
