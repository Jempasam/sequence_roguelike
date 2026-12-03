import type { Point } from "../../../../../engine/math"
import type { ArenaShape } from "../../../sim/arena/ArenaShape"
import { Vector2 } from "../../../sim/base/Vector2"
import * as Areas from "../../../sim/battle/area/Areas"
import type { LandmarkStyle, ReliefStyle } from "../../look/arenaStyles"

import { draw, seedOf } from "./reliefDecor"

/** The most landmarks standing around an arena. */
const MOST_OUTSIDE = 2

/** How far past the box of an arena the ground a landmark takes stays, in meters. */
const OUTSIDE_GAP = 0.2

/** How much larger than a hole the ground of a landmark standing in it may be, in meters: a circle is cut. */
const HOLE_SLACK = 0.05

/** How far down the box of an arena those at its sides stand, as a share of its height. */
const SIDE_DEPTH = 0.35

/** How far along the box of an arena those north of it stand from its corners, as a share of its width. */
const NORTH_INSET = 0.2

/** A landmark placed: which, where the middle of its ground lies, and is it mirrored? */
export interface PlacedLandmark {
    readonly style: LandmarkStyle
    readonly at: Point

    /** How high its zone stands. */
    readonly height: number

    readonly mirrored: boolean
}

/** A place around an arena, and the side of it the place lies on. */
interface Slot {
    readonly side: "west"|"east"|"north"
    readonly at: Point
}

/** How far a point is from a closed line, and is it within it? */
export function against(loop: readonly Vector2[], { x, y }: Point): { gap: number, within: boolean } {
    const point = new Vector2(x, y)
    let gap = Infinity
    let within = false
    for(let index = 0; index < loop.length; index++){
        const from = loop[index]
        const to = loop[(index + 1) % loop.length]
        gap = Math.min(gap, Areas.distanceToSegment(point, from, to))
        if((from.y > y) !== (to.y > y) && x < from.x + (y - from.y) / (to.y - from.y) * (to.x - from.x)){
            within = !within
        }
    }
    return { gap, within }
}

/**
 * The places around the box of an arena for a landmark of a radius, those seen best first: at its sides, then
 * north of it. None lies south, where it would stand before the floor.
 */
function outsideSlots({ width, height }: ArenaShape, radius: number): Slot[] {
    const away = radius + OUTSIDE_GAP
    return [
        { side: "west", at: { x: -away, y: height * SIDE_DEPTH } },
        { side: "east", at: { x: width + away, y: height * SIDE_DEPTH } },
        { side: "north", at: { x: width * NORTH_INSET, y: -away } },
        { side: "north", at: { x: width * (1 - NORTH_INSET), y: -away } },
    ]
}

/** Do the grounds of a landmark at a point and of those placed lie apart? */
function isClear(at: Point, radius: number, placed: readonly PlacedLandmark[]): boolean {
    return placed.every(each => Math.hypot(each.at.x - at.x, each.at.y - at.y) >= radius + each.style.radius)
}

/** How many of a style are among those placed. */
function countOf(style: LandmarkStyle, placed: readonly PlacedLandmark[]): number {
    return placed.filter(each => each.style === style).length
}

/**
 * The landmarks around an arena, one a side at most, picked by a seed among those that fit.
 *
 * @param within - Those already in its holes: they count toward the most of their style.
 */
function placeOutside(
    shape: ArenaShape, styles: readonly LandmarkStyle[], height: number, seed: number,
    within: readonly PlacedLandmark[],
): PlacedLandmark[] {
    const placed: PlacedLandmark[] = []
    const taken = new Set<Slot["side"]>()
    for(let index = 0; index < outsideSlots(shape, 0).length && placed.length < MOST_OUTSIDE; index++){
        const fitting = styles.flatMap(style => {
            const slot = outsideSlots(shape, style.radius)[index]
            const fits = !taken.has(slot.side) && countOf(style, [...within, ...placed]) < style.most
                && isClear(slot.at, style.radius, placed)
            return fits ? [{ style, slot }] : []
        })
        if(fitting.length === 0) continue
        const { style, slot } = fitting[Math.floor(draw(index, 0, 0, seed) * fitting.length)]
        taken.add(slot.side)
        placed.push({ style, at: slot.at, height, mirrored: draw(index, 0, 1, seed) < 0.5 })
    }
    return placed
}

/** The landmarks in the holes of an arena, the largest holes served first, one a hole at most. */
function placeInHoles(
    shape: ArenaShape, styles: readonly LandmarkStyle[], height: number, seed: number,
): PlacedLandmark[] {
    const rooms = shape.loops.slice(1).map(loop => {
        const across = loop.map(point => point.x)
        const down = loop.map(point => point.y)
        const at = {
            x: (Math.min(...across) + Math.max(...across)) / 2,
            y: (Math.min(...down) + Math.max(...down)) / 2,
        }
        const { gap, within } = against(loop, at)
        return { at, radius: within ? gap : 0 }
    }).sort((one, other) => other.radius - one.radius)
    const placed: PlacedLandmark[] = []
    rooms.forEach(({ at, radius }, index) => {
        const fitting = styles.filter(style => {
            return style.radius <= radius + HOLE_SLACK && countOf(style, placed) < style.most
        })
        if(fitting.length === 0) return
        const style = fitting[Math.floor(draw(index, 1, 0, seed) * fitting.length)]
        placed.push({ style, at, height, mirrored: draw(index, 1, 1, seed) < 0.5 })
    })
    return placed
}

/** The landmarks of an arena in relief, around it and in its holes, always the same for a shape and a key. */
export function landmarksOf(shape: ArenaShape, style: ReliefStyle, key: string): PlacedLandmark[] {
    const seed = seedOf(`${key} landmarks ${shape.width}x${shape.height}`)
    // THE HOLES FIRST: WHAT STANDS IN THEM IS SEEN BEST //
    const holed = placeInHoles(shape, style.hole.landmarks, style.hole.height, seed)
    return [...placeOutside(shape, style.outside.landmarks, style.outside.height, seed, holed), ...holed]
}
