import { Vector2 } from "../../base/Vector2"
import type { Pose } from "../Action"
import type { Arena } from "../Arena"
import { Box } from "../hitbox/Box"
import { Disk } from "../hitbox/Disk"
import type { Hitbox } from "../hitbox/Hitbox"
import { COLLISION_SLACK } from "../rules"

import * as engine from "./engine.c"
import { BACK_OUT_STEP, CAST_STEP, LOOK_AHEAD, PATH_CELL, PATH_REACHED, PATH_START_REACH } from "./settings"

engine.setRules(
    CAST_STEP, COLLISION_SLACK, LOOK_AHEAD, BACK_OUT_STEP, PATH_CELL, PATH_START_REACH, PATH_REACHED,
)

/** What the engine reads of a body: a unit is one. */
export interface Body extends Pose {
    readonly hitbox: Hitbox
}

/** A segment with a radius around it. Its ends one point, it is a disk. */
export interface Capsule {
    readonly from: Vector2
    readonly to: Vector2

    /** In meters. */
    readonly radius: number
}

/** A body that looks around it. */
export interface Eye extends Body {
    /** How far it sees from the edge of its body, in meters, infinite for no limit. */
    readonly sightRange: number

    /** How wide it sees, in degrees, around where it faces. */
    readonly sightAngle: number
}

/** What defines a group of bodies to ask about: not forcibly all those of a battle. */
export interface PhysicsGroupDef<B extends Body> {
    /** In an order that matters: of two bodies found, the first one wins. */
    readonly bodies: readonly B[]

    /** The arena around them, its box and its walls, none by default. */
    readonly arena?: Arena|null

    /**
     * Do the walls inside the box of the arena count, as they do by default? Without them only its edges do,
     * as for a sight that nothing stops.
     */
    readonly walled?: boolean
}

/** What {@link Physics.overlap} gives when a wall is in the way. */
export const WALL: unique symbol = Symbol("wall")

/** Where a body cast along a way stops. */
export interface CastHit {
    readonly to: Vector2

    /** How far it went, in meters. */
    readonly distance: number

    /** The first point of the way it could not stand at, none when nothing blocked it. */
    readonly blockedAt: Vector2|null

    /**
     * The last point before it that was not refused, none when nothing blocked it: it may brush bodies there,
     * unlike where it stops.
     */
    readonly lastOpen: Vector2|null
}

/** How far a line goes, and the body it meets there, none for none. */
export interface LineHit<B> {
    readonly distance: number
    readonly body: B|null
}

/** The groups a path is searched among. */
export interface PathGroups<B extends Body> {
    /** The bodies that keep the mover from standing on a point, with the walls. */
    readonly stand: PhysicsGroup<B>

    /** The bodies that block the mover going in a straight line, with the walls. */
    readonly walk: PhysicsGroup<B>

    /** The bodies a blocked line may run into, to tell when it runs into the target. */
    readonly strikables: PhysicsGroup<B>
}

/** The room of the groups created since it was opened, freed when it closes. */
interface Scope {
    open: boolean
}

/**
 * A group of bodies written in the memory of the engine: a picture of them, made again once one of them
 * moves, changes size or leaves. It lives as long as the scope it was created in.
 */
export class PhysicsGroup<B extends Body> {


    constructor(
        /** Its bodies, by the place the engine gives them. */
        public readonly bodies: readonly B[],
        address: number,
        scope: Scope,
    ){
        this.#address = address
        this.#scope = scope
    }


    /**
     * Where it stands in the memory of the engine.
     *
     * @throws {@link Error} Once its scope is closed.
     */
    public get address(): number {
        if(!this.#scope.open) throw new Error("A physics group is used outside the scope it was created in.")
        return this.#address
    }


    readonly #address: number
    readonly #scope: Scope
}

/** The kinds of shapes of the engine. */
const DISK_KIND = 0
const BOX_KIND = 1

/**
 * The numbers of the memory of the engine. It holds everything in room set apart from the start and allocates
 * nothing, so its memory never grows and one view of it lasts.
 */
const numbers = new Float64Array(engine.memory.buffer)

/** @throws {@link Error} For a shape the engine does not know. */
function unknownShape(): never {
    throw new Error("The physics engine does not know this shape.")
}

/**
 * Write the measures of a shape: its half length, the radius of a disk, its half width, its reach and its
 * kind, each a stride after the one before.
 */
function writeShape(hitbox: Hitbox, at: number, stride: number): void {
    if(hitbox instanceof Disk){
        numbers[at] = hitbox.radius
        numbers[at + stride] = 0
        numbers[at + stride * 2] = hitbox.radius
        numbers[at + stride * 3] = DISK_KIND
        return
    }
    if(!(hitbox instanceof Box)) unknownShape()
    numbers[at] = hitbox.length / 2
    numbers[at + stride] = hitbox.width / 2
    numbers[at + stride * 2] = hitbox.reach
    numbers[at + stride * 3] = BOX_KIND
}

/** Tell the engine the shape the next query tests or moves. */
function setMover(hitbox: Hitbox, { x, y }: Vector2): void {
    if(hitbox instanceof Disk) engine.setMover(DISK_KIND, hitbox.radius, 0, hitbox.radius, x, y)
    else if(hitbox instanceof Box){
        engine.setMover(BOX_KIND, hitbox.length / 2, hitbox.width / 2, hitbox.reach, x, y)
    }
    else unknownShape()
}

/** How many numbers the engine reads of an eye. */
const EYE_FIELDS = 6

/**
 * Write the eyes of the next sight query: of each its point, where it faces, half its angle in radians and
 * how far it sees from its point.
 *
 * @returns How many it wrote, at most as many as a group holds bodies.
 */
function writeEyes(eyes: readonly Eye[]): number {
    if(eyes.length > MAX_EYES) throw new Error(`No more than ${MAX_EYES} eyes look at once, not ${eyes.length}.`)
    const start = engine.eyeBuffer() / Float64Array.BYTES_PER_ELEMENT
    eyes.forEach(({ position, direction, hitbox, sightRange, sightAngle }, index) => {
        const at = start + index * EYE_FIELDS
        numbers[at] = position.x
        numbers[at + 1] = position.y
        numbers[at + 2] = direction.x
        numbers[at + 3] = direction.y
        numbers[at + 4] = sightAngle * Math.PI / 360
        numbers[at + 5] = sightRange + hitbox.inner
    })
    return eyes.length
}

/** The most eyes one query takes. */
const MAX_EYES = 1024

/**
 * The questions of space of a battle, answered by an engine in C: collisions, casts, lines, sight and paths
 * among groups of bodies. It knows nothing of battles nor of units.
 *
 * @remarks
 * It gives the same bits as the shapes in TypeScript, so a preview and the play agree on every machine.
 */
export class Physics {


    /**
     * Run some work, then free every group it created, even when it fails. Scopes nest.
     */
    public static scope<T>(work: () => T): T {
        const position = engine.mark()
        const outer = Physics.#scope
        const scope: Scope = { open: true }
        Physics.#scope = scope
        try {
            return work()
        } finally {
            scope.open = false
            Physics.#scope = outer
            engine.release(position)
        }
    }

    /**
     * Write a group of bodies once, for as many questions as wanted.
     *
     * @throws {@link Error} Outside a scope, or when the groups of the open scopes hold too many bodies.
     */
    public static create<B extends Body>(def: PhysicsGroupDef<B>): PhysicsGroup<B> {
        const { bodies, arena, walled = true } = def
        const scope = Physics.#scope
        if(!scope) throw new Error("A physics group is created inside a scope.")
        const address = Physics.#write(bodies)
        if(arena){
            engine.setArena(address, arena.width, arena.height)
            if(walled && arena.walls.length > 0) engine.setWalls(address, Physics.#write(arena.walls))
        }
        return new PhysicsGroup(bodies, address, scope)
    }

    /** Do two capsules touch? */
    public static capsulesTouch(first: Capsule, second: Capsule): boolean {
        return engine.capsulesTouch(
            first.from.x, first.from.y, first.to.x, first.to.y, first.radius,
            second.from.x, second.from.y, second.to.x, second.to.y, second.radius,
        ) === 1
    }

    /** The bodies of a group whose enclosing disk may touch a capsule, in the order of the group. */
    public static bodiesTouching<B extends Body>(group: PhysicsGroup<B>, { from, to, radius }: Capsule): B[] {
        const count = engine.bodiesTouching(group.address, from.x, from.y, to.x, to.y, radius)
        const start = engine.results() / Float64Array.BYTES_PER_ELEMENT
        return Array.from(numbers.subarray(start, start + count), index => group.bodies[index])
    }

    /**
     * What a shape set at a pose overlaps by more than a slack: {@link WALL} when bounded and across the
     * walls of the group, else its first body, else none.
     */
    public static overlap<B extends Body>(
        group: PhysicsGroup<B>, hitbox: Hitbox, { position, direction }: Pose, slack = 0, bounded = true,
    ): B|typeof WALL|null {
        setMover(hitbox, direction)
        const found = engine.overlap(group.address, position.x, position.y, slack, bounded ? 1 : 0)
        if(found === -2) return WALL
        return found < 0 ? null : group.bodies[found]
    }

    /**
     * Every body of a group a shape set at a pose overlaps by more than a slack, in the order of the group:
     * the walls are not bodies.
     */
    public static overlapAll<B extends Body>(
        group: PhysicsGroup<B>, hitbox: Hitbox, { position, direction }: Pose, slack = 0,
    ): B[] {
        setMover(hitbox, direction)
        const count = engine.overlapAll(group.address, position.x, position.y, slack)
        const start = engine.results() / Float64Array.BYTES_PER_ELEMENT
        return Array.from(numbers.subarray(start, start + count), index => group.bodies[index])
    }

    /**
     * Move a body from a point along a direction, up to a distance or the first obstacle of a group: it goes
     * past what it only brushes, and stops at the last point where it touched nothing.
     *
     * @param mover - The body that moves, its shape and where it faces: not one of the group.
     * @param bounded - Do the walls of the group stop it?
     */
    public static cast<B extends Body>(
        group: PhysicsGroup<B>, mover: Body, from: Vector2, direction: Vector2, distance: number,
        bounded = true,
    ): CastHit {
        setMover(mover.hitbox, mover.direction)
        const blocked = engine.cast(
            group.address, from.x, from.y, direction.x, direction.y, distance, bounded ? 1 : 0,
        )
        const start = engine.results() / Float64Array.BYTES_PER_ELEMENT
        return {
            to: new Vector2(numbers[start], numbers[start + 1]),
            distance: numbers[start + 2],
            blockedAt: blocked ? new Vector2(numbers[start + 3], numbers[start + 4]) : null,
            lastOpen: blocked ? new Vector2(numbers[start + 5], numbers[start + 6]) : null,
        }
    }

    /**
     * Follow a line from a point along a direction a meter long, up to a reach or the first body of a group:
     * of two met as far, the later one.
     */
    public static ray<B extends Body>(
        group: PhysicsGroup<B>, from: Vector2, direction: Vector2, reach: number,
    ): LineHit<B> {
        const found = engine.ray(group.address, from.x, from.y, direction.x, direction.y, reach)
        const start = engine.results() / Float64Array.BYTES_PER_ELEMENT
        return { distance: numbers[start], body: found < 0 ? null : group.bodies[found] }
    }

    /**
     * The targets at least one eye sees, in the order of their group: any part of their shape within its
     * angle and its range that no blocker in front of it hides. A blocker holding an eye, or being the
     * target, hides nothing from it.
     */
    public static seen<B extends Body, T extends Body>(
        blockers: PhysicsGroup<B>, eyes: readonly Eye[], targets: PhysicsGroup<T>,
    ): T[] {
        const count = engine.seen(blockers.address, targets.address, writeEyes(eyes))
        const start = engine.results() / Float64Array.BYTES_PER_ELEMENT
        return Array.from(numbers.subarray(start, start + count), index => targets.bodies[index])
    }

    /**
     * The zone an eye sees past the blockers, within the walls of their group: a polygon whose first point,
     * the eye, sees all the others, so it fills as a fan. All around, it closes on its second point. Its
     * curves are drawn with straight sides: only {@link Physics.seen} says what is seen.
     */
    public static field<B extends Body>(blockers: PhysicsGroup<B>, eye: Eye): Vector2[] {
        writeEyes([eye])
        const count = engine.field(blockers.address)
        const start = engine.results() / Float64Array.BYTES_PER_ELEMENT
        const points = Array.from({ length: count }, (_, index) => {
            return new Vector2(numbers[start + index * 2], numbers[start + index * 2 + 1])
        })
        if(eye.sightAngle >= 360 && points.length > 0) points.push(points[0])
        return [eye.position, ...points]
    }

    /**
     * The way a body would walk from a point to a target, around the walls and the bodies of the groups,
     * searched on a grid: the points it turns at, the first one in a straight line from where it leaves. When
     * no way leads there, it goes as near as it can. None when it cannot get any nearer than it stands.
     *
     * @param groups - The arena of the stand group is the one searched.
     * @param contact - How near its middle is to the middle of the target once there, in meters.
     * @param turns - The most turns wanted, all of them by default.
     * @throws {@link Error} When the stand group has no arena, or one too large to search.
     */
    public static findPath<B extends Body>(
        { stand, walk, strikables }: PathGroups<B>, mover: Body, from: Vector2, target: B, contact: number,
        bounded = true, turns = Infinity,
    ): Vector2[] {
        setMover(mover.hitbox, mover.direction)
        const count = engine.findPath(
            stand.address, walk.address, strikables.address, from.x, from.y,
            target.position.x, target.position.y, strikables.bodies.indexOf(target), contact,
            bounded ? 1 : 0, turns === Infinity ? -1 : turns,
        )
        if(count < 0) throw new Error("No path is searched without an arena, or in one too large.")
        const start = engine.results() / Float64Array.BYTES_PER_ELEMENT
        return Array.from({ length: count }, (_, turn) => {
            return new Vector2(numbers[start + turn * 2], numbers[start + turn * 2 + 1])
        })
    }


    static #scope: Scope|null = null

    /** Write bodies in a new group of the engine: where it stands. */
    static #write(bodies: readonly Body[]): number {
        const address = engine.createGroup(bodies.length)
        if(address === 0) throw new Error(`No room for a physics group of ${bodies.length} bodies.`)
        const start = engine.groupBodies(address) / Float64Array.BYTES_PER_ELEMENT
        const capacity = bodies.length + (bodies.length & 1)
        for(let index = 0; index < bodies.length; index++){
            const { position, direction, hitbox } = bodies[index]
            const at = start + index
            numbers[at] = position.x
            numbers[at + capacity] = position.y
            numbers[at + capacity * 2] = direction.x
            numbers[at + capacity * 3] = direction.y
            writeShape(hitbox, at + capacity * 4, capacity)
        }
        return address
    }
}
