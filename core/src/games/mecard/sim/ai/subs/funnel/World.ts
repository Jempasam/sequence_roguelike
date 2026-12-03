import { effectAt, offsetOf, vectorOf } from "../../../consequence/CardSheet"
import type { Offset, PlaceEffect, Side } from "../../../consequence/CardSheet"
import { Vector2 } from "../../../base/Vector2"
import type { Pose } from "../../../battle/Action"
import type { Unit } from "../../../battle/Unit"

import type { Block } from "./blocks"
import type { Scene } from "./Scene"

/** A unit a block reaches in a world, and what the block does to it. */
export interface Reached {
    readonly unit: Unit
    readonly side: Side
    readonly effect: PlaceEffect
}

/** A unit one of our blocks moved. */
export interface Push {
    /** The unit moved, by its place among the units of the battle. */
    readonly index: number

    /** The pass it was moved in, 0 the first. */
    readonly pass: number

    readonly from: Vector2

    /** Where it ends, kept within the walls. */
    readonly to: Vector2

    /** Did a wall stop it short? */
    readonly wall: boolean

    /** The hearts its shock against that wall takes, 0 when no wall stopped it. */
    readonly slam: number
}

/**
 * The battle as it is imagined partway through a chain: where our unit stands and faces, and where the others
 * are, those the scene thinks of moved by what our blocks did to them, the walls stopping all of them. A
 * world never changes: a block gives another.
 */
export class World {

    /** The world as the round starts. */
    public static start(scene: Scene): World {
        const { position, direction } = scene.unit
        return new World(scene, { position, direction }, 0, new Map(), [])
    }

    private constructor(
        public readonly scene: Scene,
        public readonly pose: Pose,

        /** The pass the next action plays in, 0 the first. */
        public readonly pass: number,

        private readonly shifts: ReadonlyMap<number, Vector2>,

        /** What our blocks moved so far, the first one first. */
        public readonly pushes: readonly Push[],
    ){}


    /** Where a unit, by its index, is at a pass, that of the next action by default. */
    public positionOf(index: number, pass = this.pass): Vector2 {
        const position = this.scene.positionAt(index, pass)
        const shift = this.shifts.get(index)
        return shift ? position.plus(shift) : position
    }

    /** Which side a unit is on, from ours. */
    public sideOf(unit: Unit): Side {
        return unit.team === this.scene.unit.team ? "ally" : "foe"
    }

    /** The nearest living unit of a side, by its index, ours left out, none when there is none. */
    public nearest(side: Side): number|null {
        let found: number|null = null
        let best = Infinity
        this.scene.view.units.forEach((unit, index) => {
            if(unit === this.scene.unit || !unit.alive || !unit.targetable) return
            if(this.sideOf(unit) !== side) return
            const distance = this.positionOf(index).distance(this.pose.position)
            if(distance < best){
                best = distance
                found = index
            }
        })
        return found
    }

    /** The living units, ours left out, a block reaches from here: found once for each block. */
    public reached(block: Block): readonly Reached[] {
        let found = this.#reached.get(block)
        if(!found){
            found = this.#reach(block)
            this.#reached.set(block, found)
        }
        return found
    }

    /** The world once our unit played a block from here. */
    public after(block: Block): World {
        const { sheet } = block
        const { position, direction } = this.pose
        const { arena, units } = this.scene.view
        // WHAT IT MOVES, SEEN FROM WHERE WE STAND BEFORE IT //
        const shifts = new Map(this.shifts)
        let pushes = this.pushes
        for(const { unit, effect } of this.reached(block)){
            const move = vectorOf(effect.shift, direction)
            if(move.length === 0) continue
            const index = units.indexOf(unit)
            const from = this.positionOf(index)
            const wanted = from.plus(move)
            const wall = unit.bounded && !arena.inside(wanted, unit.radius)
            const to = wall ? arena.clamped(wanted, unit.radius) : wanted
            shifts.set(index, (shifts.get(index) ?? Vector2.ZERO).plus(to.minus(from)))
            const slam = wall ? effect.slam : 0
            pushes = [...pushes, { index, pass: this.pass, from, to, wall, slam }]
        }
        // WHERE WE END, AND WHERE WE FACE //
        const faced = this.#target(sheet.turnsToward)
        const sought = this.#target(sheet.movesToward)
        let moved = position.plus(vectorOf(sheet.self.move, direction))
        if(sought !== null){
            const target = this.positionOf(sought)
            const way = target.minus(position)
            const contact = this.scene.unit.radius + units[sought].radius
            const length = Math.max(0, Math.min(sheet.stride, way.length - contact))
            moved = position.plus((way.normalized ?? Vector2.ZERO).times(length))
        }
        // THE WALLS STOP US, UNLESS WE STOOD BEYOND THEM ALREADY //
        const { radius, bounded } = this.scene.unit
        if(bounded && !arena.inside(moved, radius) && arena.inside(position, radius)){
            moved = arena.clamped(moved, radius)
        }
        const turned = sheet.self.absolute
            ? new Vector2(sheet.self.facing.across, sheet.self.facing.ahead)
            : vectorOf(sheet.self.facing, direction)
        const toward = faced === null ? null : this.positionOf(faced).minus(moved).normalized
        const facing = toward ?? turned.normalized ?? direction
        const pass = this.pass + (block.action ? 1 : 0)
        return new World(this.scene, { position: moved, direction: facing }, pass, shifts, pushes)
    }


    readonly #reached = new Map<Block, readonly Reached[]>()

    #reach(block: Block): Reached[] {
        const found: Reached[] = []
        this.scene.view.units.forEach((unit, index) => {
            if(unit === this.scene.unit || !unit.alive || !unit.touchable) return
            const side = this.sideOf(unit)
            const effect = effectAt(block.sheet[side], this.#placeOf(index))
            if(effect) found.push({ unit, side, effect })
        })
        return found
    }

    /** Where a unit is seen from our pose. */
    #placeOf(index: number): Offset {
        return offsetOf(this.positionOf(index).minus(this.pose.position), this.pose.direction)
    }

    #target(side: Side|null): number|null {
        return side === null ? null : this.nearest(side)
    }
}
