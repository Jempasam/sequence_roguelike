import { Vector2 } from "../base/Vector2"
import * as Areas from "../battle/area/Areas"
import { Box } from "../battle/hitbox/Box"
import { Disk } from "../battle/hitbox/Disk"
import type { Wall } from "../battle/Arena"

/** The most meters a side of an arena may take: what the search of a path can cover. */
export const MAX_ARENA_SIDE = 32

/** How thick the walls along the sides of a shape are, in meters, all of it past the floor. */
const WALL_THICKNESS = 0.1

/** What rounding may leave of a gap or an overlap between two things that only touch, in meters. */
const TOUCH_ROUNDING = 1e-9

/** How far apart the spots looked at for room are, in meters. */
const SPOT_STEP = 0.25

/**
 * A point of an outline, reached from the one before it by a straight side, or, with a center, by an arc
 * around it, the shorter way, half a turn at most.
 */
export interface OutlinePoint {
    readonly at: Vector2
    readonly center?: Vector2
}

/** A disc, as a round pillar of an arena is. */
export interface Circle {
    readonly center: Vector2
    readonly radius: number
}

/** A closed line: the points it goes through in turn, back to the first, or a circle. */
export type Loop = { readonly points: readonly OutlinePoint[] } | Circle

/** A loop written down: each point as `[x, y]`, with the center of the arc reaching it when one does. */
export type SavedLoop = { readonly points: readonly number[][] } | { readonly circle: readonly number[] }

/** A shape written down. */
export interface SavedShape {
    readonly outline: SavedLoop
    readonly holes: readonly SavedLoop[]
}

/** A side of a shape, from a point to another. */
interface Side {
    readonly from: Vector2
    readonly to: Vector2
}

/**
 * The shape of an arena: the outline of its floor and the holes in it, where something stands in the middle
 * of the floor. All of it is moved so the box of the outline starts at the origin.
 *
 * @remarks
 * Each loop is cut into straight sides, an arc in thirty-seconds of a turn with written out cosines, so every
 * machine cuts it the same. The floor lies on the right of every side, going along it. A round hole stays a
 * true disc.
 */
export class ArenaShape {


    /** The outline of the floor, as given, moved to the origin. */
    public readonly outline: Loop

    /** The holes in the floor, as given, moved to the origin. */
    public readonly holes: readonly Loop[]

    /** How many meters wide the box of the outline is. */
    public readonly width: number

    /** How many meters high it is. */
    public readonly height: number

    /**
     * The corners of each loop cut into straight sides, the outline first, the floor on the right going
     * around: what is drawn.
     */
    public readonly loops: readonly (readonly Vector2[])[]

    /**
     * @throws {@link Error} When a loop has fewer than three corners or an arc whose ends are not as far from
     * its center, when two sides cross or touch, when a hole is not on the floor, or when the box is larger
     * than the search of a path can cover.
     */
    constructor(outline: Loop, holes: readonly Loop[] = []){
        const rough = cut(outline)
        const left = Math.min(...rough.map(point => point.x))
        const top = Math.min(...rough.map(point => point.y))
        const origin = new Vector2(left, top)
        this.outline = moved(outline, origin)
        this.holes = holes.map(hole => moved(hole, origin))
        const around = oriented(cut(this.outline), 1)
        this.width = Math.max(...around.map(point => point.x))
        this.height = Math.max(...around.map(point => point.y))
        if(this.width > MAX_ARENA_SIDE || this.height > MAX_ARENA_SIDE){
            throw new Error(
                `The floor of the arena is ${this.width} by ${this.height} meters: a side may not pass ${MAX_ARENA_SIDE}.`,
            )
        }
        const inner = this.holes.map(hole => oriented(cut(hole), -1))
        this.loops = [around, ...inner]
        this.#circles = this.holes.filter(isCircle)
        const straight = this.loops.filter((_, index) => index === 0 || !isCircle(this.holes[index - 1]))
        this.#polygons = straight
        this.#sides = straight.flatMap(sidesOf)
        this.#check()
    }

    /** A shape read back from what {@link ArenaShape.save} wrote. */
    public static load({ outline, holes }: SavedShape): ArenaShape {
        return new ArenaShape(loadedLoop(outline), holes.map(loadedLoop))
    }


    /** What it is made of, to write down. */
    public save(): SavedShape {
        return { outline: savedLoop(this.outline), holes: this.holes.map(savedLoop) }
    }

    /** Is a point on the floor: within the outline and out of the holes, their edges included? */
    public floorAt(point: Vector2): boolean {
        for(const circle of this.#circles){
            if(point.distance(circle.center) < circle.radius - TOUCH_ROUNDING) return false
        }
        if(this.#sides.some(side => distanceTo(point, side) <= TOUCH_ROUNDING)) return true
        return isWithin(point, this.#polygons)
    }

    /** Is the whole of a disc on the floor, which it may touch the edges of? */
    public holds(point: Vector2, radius: number): boolean {
        if(!this.floorAt(point)) return false
        const least = radius - TOUCH_ROUNDING
        return this.#sides.every(side => distanceTo(point, side) >= least)
            && this.#circles.every(circle => point.distance(circle.center) - circle.radius >= least)
    }

    /**
     * The closest point to another where a disc of a radius stands on the floor, among those a quarter of a
     * meter apart when the point itself is none; the middle of the box when the floor has no such room.
     */
    public nearest(point: Vector2, radius: number): Vector2 {
        if(this.holds(point, radius)) return point
        const across = Math.round(this.width / SPOT_STEP)
        const down = Math.round(this.height / SPOT_STEP)
        const column = Math.min(across, Math.max(0, Math.round(point.x / SPOT_STEP)))
        const row = Math.min(down, Math.max(0, Math.round(point.y / SPOT_STEP)))
        let best: Vector2|null = null
        let gap = Infinity
        // SQUARE RINGS AROUND THE POINT, UNTIL NONE LEFT CAN BE CLOSER //
        for(let ring = 0; ring <= Math.max(across, down) && (ring - 1) * SPOT_STEP <= gap; ring++){
            for(let y = row - ring; y <= row + ring; y++){
                const step = Math.abs(y - row) === ring ? 1 : 2 * ring
                for(let x = column - ring; x <= column + ring; x += Math.max(1, step)){
                    if(x < 0 || y < 0 || x > across || y > down) continue
                    const spot = new Vector2(x * SPOT_STEP, y * SPOT_STEP)
                    const away = spot.distance(point)
                    if(away < gap && this.holds(spot, radius)){
                        gap = away
                        best = spot
                    }
                }
            }
        }
        return best ?? new Vector2(this.width / 2, this.height / 2)
    }

    /**
     * The stretches of floor along a straight line across the box, in meters from its start, going down for
     * an upright line, right for a level one, the round holes taken as their drawn corners. Right on a side
     * of the shape, what lies across is not told: look a hair to each side.
     *
     * @param at - Where the line lies: its x when upright, else its y.
     */
    public floorSpans(upright: boolean, at: number): [from: number, to: number][] {
        const crossings = this.loops.flatMap(loop => sidesOf(loop).flatMap(({ from, to }) => {
            const [a, b] = upright ? [from.x, to.x] : [from.y, to.y]
            if((a > at) === (b > at)) return []
            const [start, end] = upright ? [from.y, to.y] : [from.x, to.x]
            return [start + (at - a) / (b - a) * (end - start)]
        })).sort((one, other) => one - other)
        const spans: [number, number][] = []
        for(let index = 0; index + 1 < crossings.length; index += 2){
            spans.push([crossings[index], crossings[index + 1]])
        }
        return spans
    }

    /** The spot of the floor closest to the middle of the box of the arena. */
    public middle(): Vector2 {
        return this.nearest(new Vector2(this.width / 2, this.height / 2), 0.5)
    }

    /**
     * Where units may start, on the floor: rows a meter apart from one end of the arena, a spot every two
     * meters of a row.
     *
     * @param bottom - Start from the bottom row, else from the top one.
     * @param count - How many spots.
     */
    public starts(bottom: boolean, count: number): Vector2[] {
        const spots: Vector2[] = []
        for(let row = 0; row + 0.5 < this.height; row++){
            const y = bottom ? this.height - 0.5 - row : row + 0.5
            const free: Vector2[] = []
            for(let x = 0.5; x < this.width; x++){
                const spot = new Vector2(x, y)
                if(this.holds(spot, 0.5)) free.push(spot)
            }
            for(const spot of free.filter((_, index) => index % 2 === 0)){
                spots.push(spot)
                if(spots.length === count) return spots
            }
        }
        return spots
    }

    /**
     * The walls along its sides: a thin box past each straight side, turned along it, and a disc for each
     * round hole. Each lies a rounding short of the floor, so a body touching the edge of it is clear.
     */
    public walls(): Wall[] {
        const straight = this.#sides.map(({ from, to }) => {
            const along = to.minus(from)
            const direction = along.times(1 / along.length)
            const past = direction.left.times(WALL_THICKNESS / 2 + TOUCH_ROUNDING)
            return {
                position: from.plus(along.times(0.5)).plus(past), direction,
                hitbox: new Box(along.length, WALL_THICKNESS),
            }
        })
        const round = this.#circles.map(({ center, radius }) => {
            return { position: center, direction: Vector2.RIGHT, hitbox: new Disk(radius - TOUCH_ROUNDING) }
        })
        return [...straight, ...round]
    }


    /** The loops that are made of straight sides, all but the round holes. */
    readonly #polygons: readonly (readonly Vector2[])[]
    readonly #sides: readonly Side[]
    readonly #circles: readonly Circle[]

    /** Refuse sides that meet, and holes out of the floor. */
    #check(): void {
        const sides = this.#sides
        for(let one = 0; one < sides.length; one++){
            for(let other = one + 1; other < sides.length; other++){
                if(meet(sides[one], sides[other])){
                    throw new Error(`Two sides of the shape of the arena cross or touch, at ${sides[one].from}.`)
                }
            }
        }
        const around = [this.loops[0]]
        this.holes.forEach((hole, index) => {
            const start = this.loops[index + 1][0]
            const others = this.#polygons.slice(1).filter(loop => loop !== this.loops[index + 1])
            const out = !isWithin(start, around) || others.some(loop => isWithin(start, [loop]))
            const crossed = isCircle(hole) && (
                !isWithin(hole.center, around)
                || sides.some(side => distanceTo(hole.center, side) <= hole.radius)
                || this.#circles.some(circle => circle !== hole
                    && circle.center.distance(hole.center) <= circle.radius + hole.radius)
            )
            if(isCircle(hole) ? crossed : out){
                throw new Error(`A hole of the arena is not within its floor, apart from the others, at ${start}.`)
            }
        })
    }
}

function isCircle(loop: Loop): loop is Circle {
    return "radius" in loop
}

/** The corners of a loop cut into straight sides. */
function cut(loop: Loop): Vector2[] {
    if(isCircle(loop)){
        return Areas.THIRTY_SECONDS.map(([cos, sin]) => {
            return loop.center.plus(new Vector2(cos * loop.radius, sin * loop.radius))
        })
    }
    const { points } = loop
    const corners = points.flatMap(({ at, center }, index) => {
        if(!center) return [at]
        return arc(points[(index + points.length - 1) % points.length].at, at, center)
    })
    if(corners.length < 3) throw new Error("A loop of the shape of an arena needs three corners at least.")
    return corners
}

/** The corners of an arc around a center, the shorter way, its start left out. */
function arc(from: Vector2, to: Vector2, center: Vector2): Vector2[] {
    const start = from.minus(center)
    const end = to.minus(center)
    if(Math.abs(start.length - end.length) > 1e-6){
        throw new Error(`The ends of an arc around ${center} are not as far from it.`)
    }
    const side = start.x * end.y - start.y * end.x >= 0 ? 1 : -1
    const corners: Vector2[] = []
    for(let step = 1; step < Areas.THIRTY_SECONDS.length / 2; step++){
        const [cos, sin] = Areas.THIRTY_SECONDS[step]
        const turned = start.rotated(cos, side * sin)
        if((turned.x * end.y - turned.y * end.x) * side <= 1e-9) break
        corners.push(center.plus(turned))
    }
    corners.push(to)
    return corners
}

/** The corners of a loop turning clockwise on screen for a positive way, the other way for a negative one. */
function oriented(corners: Vector2[], way: 1|-1): Vector2[] {
    const area = sidesOf(corners).reduce((sum, { from, to }) => sum + from.x * to.y - to.x * from.y, 0)
    return area * way >= 0 ? corners : [...corners].reverse()
}

function sidesOf(corners: readonly Vector2[]): Side[] {
    return corners.map((from, index) => ({ from, to: corners[(index + 1) % corners.length] }))
}

/** A loop moved so a point comes to the origin. */
function moved(loop: Loop, origin: Vector2): Loop {
    if(isCircle(loop)) return { center: loop.center.minus(origin), radius: loop.radius }
    return {
        points: loop.points.map(({ at, center }) => {
            return { at: at.minus(origin), ...center ? { center: center.minus(origin) } : {} }
        }),
    }
}

function distanceTo(point: Vector2, { from, to }: Side): number {
    return Areas.distanceToSegment(point, from, to)
}

/** Is a point within an odd number of some loops, a hole within an outline counting it out? */
function isWithin({ x, y }: Vector2, loops: readonly (readonly Vector2[])[]): boolean {
    let within = false
    for(const loop of loops){
        for(const { from, to } of sidesOf(loop)){
            if((from.y > y) === (to.y > y)) continue
            if(x < from.x + (y - from.y) / (to.y - from.y) * (to.x - from.x)) within = !within
        }
    }
    return within
}

/** Do two sides cross, or touch elsewhere than at an end they share as a loop goes on? */
function meet(one: Side, other: Side): boolean {
    const shared = [one.from, one.to].filter(point => point.equals(other.from) || point.equals(other.to))
    const turn = (a: Vector2, b: Vector2, c: Vector2): number => {
        return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
    }
    const followed = one.to.equals(other.from) || other.to.equals(one.from)
    if(followed && shared.length === 1) return false
    if(shared.length > 0) return true
    const first = turn(one.from, one.to, other.from)
    const second = turn(one.from, one.to, other.to)
    const third = turn(other.from, other.to, one.from)
    const fourth = turn(other.from, other.to, one.to)
    if(first * second < 0 && third * fourth < 0) return true
    return [other.from, other.to].some(point => distanceTo(point, one) <= TOUCH_ROUNDING)
        || [one.from, one.to].some(point => distanceTo(point, other) <= TOUCH_ROUNDING)
}

function savedLoop(loop: Loop): SavedLoop {
    if(isCircle(loop)) return { circle: [loop.center.x, loop.center.y, loop.radius] }
    return {
        points: loop.points.map(({ at, center }) => center ? [at.x, at.y, center.x, center.y] : [at.x, at.y]),
    }
}

function loadedLoop(saved: SavedLoop): Loop {
    if("circle" in saved){
        const [x, y, radius] = saved.circle
        return { center: new Vector2(x, y), radius }
    }
    return {
        points: saved.points.map(([x, y, cx, cy]) => {
            return { at: new Vector2(x, y), ...cx === undefined ? {} : { center: new Vector2(cx, cy) } }
        }),
    }
}
