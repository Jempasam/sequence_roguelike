import { MultiModelSurface, Painter, Primitive, Sprite } from "../../../../../engine/gpu"
import type { Gpu, MultiModel } from "../../../../../engine/gpu"
import { Color, Mat4 } from "../../../../../engine/math"
import type { Point } from "../../../../../engine/math"
import type { ArenaShape } from "../../../sim/arena/ArenaShape"
import { Vector2 } from "../../../sim/base/Vector2"
import { picturesOf } from "../../look/arenaStyles"
import type { DecorPose, ReliefStyle, ZoneStyle } from "../../look/arenaStyles"

import { ARENA_ELEVATION } from "./arenaProjection"
import { seedOf, sowDecor } from "./reliefDecor"
import type { SowingBox, SownDecor, ZoneTest } from "./reliefDecor"
import { against, landmarksOf } from "./reliefLandmarks"
import type { PlacedLandmark } from "./reliefLandmarks"
import { mitred, sidePieces } from "./wallOcclusion"
import { zonePieces } from "./zoneBands"

/** How many texels a meter takes in the pictures of the zones of an arena in relief. */
export const TEXELS_PER_METER = 18

/** How many texels a meter takes in those of its decorations, finer, as those of the units. */
export const DECOR_TEXELS_PER_METER = 36

/** How far around the box of the arena what lies outside is laid, and sown, in meters. */
const OUTSIDE_REACH = 32
const SOWN_REACH = 18

/** How much taller a standing picture is made, so the tilted eye sees it as it is drawn. */
const UPRIGHT_STRETCH = 1 / Math.cos(ARENA_ELEVATION)

/** How high over its zone what lies flat is laid, so it does not flicker with it, in meters. */
const FLAT_LIFT = 0.01

/** How opaque what is hidden, the floor, the marks and the units, shows through what stands before it. */
export const GHOST_ALPHA = 0.25

/** The shade of a side, by whether it looks toward the eye. */
const FRONT_SHADE = 0.85
const FLANK_SHADE = 0.65

/** Finds the picture of a key under `mecard/arena/`. */
export type Pictures = (key: string) => Sprite

/** How wide the darker band on the ground at the foot of a wall is, in meters, and how dark against it. */
const CONTACT_WIDTH = 0.4
const CONTACT_ALPHA = 0.45

/** The models of an arena in relief, in meters: `x` right, `y` down the ground, `z` up. */
export interface ReliefModels {
    /** What is opaque: the tops, the sides, what stands. */
    readonly solid: MultiModel

    /** What is blended over it: the shadows at the foot of the walls, the rims and what lies flat. */
    readonly flat: MultiModel

    /** The floor again, drawn only where something stands before it, so it shows through. */
    readonly ghost: MultiModel
}

/** A corner of a quad: where it lies, the texel it shows, and its own shade and opacity, if any. */
type Corner = readonly [x: number, y: number, z: number, u: number, v: number, shade?: number, alpha?: number]

/** A side of a loop of the shape: from a point to another, the way to the floor across it. */
interface Edge {
    readonly from: Vector2
    readonly to: Vector2
    readonly floorward: Vector2

    /** The zone across it from the floor. */
    readonly other: ZoneStyle
}

/** The corners of the box of an arena, grown on every side. */
function boxAround({ width, height }: ArenaShape, reach: number): Point[] {
    return [
        { x: -reach, y: -reach }, { x: width + reach, y: -reach },
        { x: width + reach, y: height + reach }, { x: -reach, y: height + reach },
    ]
}

/** A decoration sown, and how high its zone stands. */
interface Raised {
    readonly decor: SownDecor
    readonly height: number
}

/**
 * The decorations of every zone of an arena, sown over its shape, each with how high its zone stands, none on
 * the ground a landmark takes.
 */
export function decorOf(
    shape: ArenaShape, style: ReliefStyle, key: string, landmarks = landmarksOf(shape, style, key),
): Raised[] {
    const [outline, ...holes] = shape.loops
    const sown = (zone: ZoneStyle, box: SowingBox, test: ZoneTest, seed: string) => {
        return sowDecor(zone.decors, box, test, seedOf(`${key} ${seed} ${shape.width}x${shape.height}`))
            .map(decor => ({ decor, height: zone.height }))
    }
    const inside = { left: 0, top: 0, right: shape.width, bottom: shape.height }
    const around = {
        left: -SOWN_REACH, top: -SOWN_REACH,
        right: shape.width + SOWN_REACH, bottom: shape.height + SOWN_REACH,
    }
    return [
        ...sown(style.floor, inside, (at, radius) => shape.holds(new Vector2(at.x, at.y), radius), "floor"),
        ...sown(style.outside, around, (at, radius) => {
            const { gap, within } = against(outline, at)
            return !within && gap >= radius
        }, "outside"),
        ...holes.flatMap((hole, index) => sown(style.hole, inside, (at, radius) => {
            const { gap, within } = against(hole, at)
            return within && gap >= radius
        }, `hole ${index}`)),
    ].filter(({ decor: { at } }) => landmarks.every(each => {
        return Math.hypot(each.at.x - at.x, each.at.y - at.y) >= each.style.radius
    }))
}

/** Draw a quad of a picture, by four corners in turn. */
function quad(painter: Painter, picture: Sprite, corners: readonly Corner[]): void {
    const vertices = corners.flatMap(([x, y, z, u, v, shade = 1, alpha = 1]) => {
        return [x, y, z, Math.round(picture.x + u), Math.round(picture.y + v), shade, shade, shade, alpha]
    })
    const indices: number[] = []
    for(let index = 1; index + 1 < corners.length; index++) indices.push(0, index, index + 1)
    painter.draw(vertices, indices, picture.texture, Primitive.TRIANGLES)
}

/** The top of a zone, its picture laid on every meter. */
function top(painter: Painter, picture: Sprite, loops: readonly (readonly Point[])[], height: number): void {
    for(const { column, row, points } of zonePieces(loops)){
        quad(painter, picture, points.map(({ x, y }): Corner => {
            return [x, y, height, (x - column) * picture.width, (y - row) * picture.height]
        }))
    }
}

/** Cut a side in pieces of a meter at most, told where each starts and ends along it. */
function alongEdge(edge: Edge, draw: (from: Vector2, to: Vector2, length: number) => void): void {
    const way = edge.to.minus(edge.from)
    const count = Math.max(1, Math.ceil(way.length - 1e-9))
    for(let index = 0; index < count; index++){
        const start = Math.min(index, way.length)
        const end = Math.min(index + 1, way.length)
        draw(
            edge.from.plus(way.times(start / way.length)), edge.from.plus(way.times(end / way.length)),
            end - start,
        )
    }
}

/** The side between the floor and what lies across an edge, with the picture of the higher of the two. */
function side(painter: Painter, edge: Edge, floor: ZoneStyle, pictures: Pictures): void {
    const { other, floorward } = edge
    const high = Math.max(floor.height, other.height)
    const low = Math.min(floor.height, other.height)
    if(high - low <= 0) return
    const raised = other.height > floor.height
    const picture = pictures(raised ? other.side : floor.side)
    // It looks toward the lower of the two.
    const looks = raised ? floorward : floorward.times(-1)
    const shade = looks.y > 0.5 ? FRONT_SHADE : FLANK_SHADE
    const pieces = sidePieces(low, high)
    alongEdge(edge, (from, to, length) => {
        for(const { upper, lower, row, upperShade, lowerShade } of pieces){
            const right = length * picture.width
            const above = (high - row - upper) * picture.height
            const below = (high - row - lower) * picture.height
            const lit = shade * upperShade
            const dim = shade * lowerShade
            quad(painter, picture, [
                [from.x, from.y, upper, 0, above, lit], [to.x, to.y, upper, right, above, lit],
                [to.x, to.y, lower, right, below, dim], [from.x, from.y, lower, 0, below, dim],
            ])
        }
    })
}

/**
 * The shadow on the ground at the foot of the walls of a loop of the shape: a band on the lower of the two
 * zones, black against the wall and fading away from it.
 *
 * @param picture - Any opaque one: a single texel of it is drawn black.
 */
function contact(
    painter: Painter, picture: Sprite, loop: readonly Vector2[], edges: readonly Edge[], floor: ZoneStyle,
): void {
    const { other } = edges[0]
    if(other.height === floor.height) return
    const raised = other.height > floor.height
    // Away from the wall, onto the lower zone.
    const away = edges.map(({ floorward }) => raised ? floorward : floorward.times(-1))
    const far = mitred(loop, away, CONTACT_WIDTH)
    const z = Math.min(floor.height, other.height) + FLAT_LIFT
    const against = ({ x, y }: Vector2): Corner => [x, y, z, 0, 0, 0, CONTACT_ALPHA]
    const faded = ({ x, y }: Vector2): Corner => [x, y, z, 0, 0, 0, 0]
    loop.forEach((from, index) => {
        const next = (index + 1) % loop.length
        quad(painter, picture, [against(from), against(loop[next]), faded(far[next]), faded(far[index])])
    })
}

/** The band along an edge, on the higher of the two zones there, when that zone has one. */
function rim(painter: Painter, edge: Edge, floor: ZoneStyle, pictures: Pictures): void {
    const { other, floorward } = edge
    const raised = other.height > floor.height
    const zone = raised ? other : floor
    if(zone.rim === null || floor.height === other.height) return
    const picture = pictures(zone.rim)
    const into = (raised ? floorward.times(-1) : floorward).times(picture.height / TEXELS_PER_METER)
    const height = zone.height + FLAT_LIFT
    alongEdge(edge, (from, to, length) => {
        const right = length * picture.width
        const far = from.plus(into)
        const end = to.plus(into)
        quad(painter, picture, [
            [from.x, from.y, height, 0, 0], [to.x, to.y, height, right, 0],
            [end.x, end.y, height, right, picture.height], [far.x, far.y, height, 0, picture.height],
        ])
    })
}

/** Where a picture of a decoration or a landmark is laid on its zone, and how. */
interface Laid {
    readonly at: Point
    readonly height: number
    readonly size: number
    readonly mirrored: boolean
}

/** A picture on its zone, centered on a point: lying flat on it, or standing on it, facing south. */
function laid(painter: Painter, picture: Sprite, pose: DecorPose, where: Laid): void {
    const { at, height, size, mirrored } = where
    const { x, y } = at
    const wide = picture.width / DECOR_TEXELS_PER_METER * size
    const tall = picture.height / DECOR_TEXELS_PER_METER * size
    const [left, right] = mirrored ? [picture.width, 0] : [0, picture.width]
    if(pose === "flat"){
        const z = height + 2 * FLAT_LIFT
        quad(painter, picture, [
            [x - wide / 2, y - tall / 2, z, left, 0], [x + wide / 2, y - tall / 2, z, right, 0],
            [x + wide / 2, y + tall / 2, z, right, picture.height],
            [x - wide / 2, y + tall / 2, z, left, picture.height],
        ])
        return
    }
    const peak = height + tall * UPRIGHT_STRETCH
    quad(painter, picture, [
        [x - wide / 2, y, peak, left, 0], [x + wide / 2, y, peak, right, 0],
        [x + wide / 2, y, height, right, picture.height], [x - wide / 2, y, height, left, picture.height],
    ])
}

/** A decoration sown, on its zone. */
function decoration(painter: Painter, { decor, height }: Raised, pictures: Pictures): void {
    const { style, at, size, mirrored } = decor
    laid(painter, pictures(style.image), style.pose, { at, height, size, mirrored })
}

/** The picture of a landmark standing, or that of its foot lying under it, when it has one. */
function landmarkPicture(
    painter: Painter, landmark: PlacedLandmark, pose: DecorPose, pictures: Pictures,
): void {
    const { style, at, height, mirrored } = landmark
    const key = pose === "stand" ? style.image : style.foot
    if(key !== null) laid(painter, pictures(key), pose, { at, height, size: 1, mirrored })
}

/**
 * The tile of a zone: the middle of its picture, which holds it three times across and down so it is shaded
 * as a tile among others.
 */
export function tileOf({ texture, x, y, width, height }: Sprite): Sprite {
    return new Sprite(texture, x + width / 3, y + height / 3, width / 3, height / 3)
}

/** The keys of the tiles of the zones of a relief. */
function tileKeys({ floor, outside, hole }: ReliefStyle): Set<string> {
    const zones = [floor, outside, hole]
    return new Set(zones.flatMap(zone => [zone.top, zone.side, ...zone.rim ? [zone.rim] : []]))
}

function recorded(gpu: Gpu, draw: (painter: Painter) => void): MultiModel {
    const surface = new MultiModelSurface(gpu)
    draw(new Painter(gpu, surface))
    return surface.build()
}

/** Record the models of a shape in a relief. */
export function reliefModels(
    gpu: Gpu, shape: ArenaShape, style: ReliefStyle, key: string, pictures: Pictures,
): ReliefModels {
    const [outline, ...holes] = shape.loops
    const rings: Edge[][] = shape.loops.map((loop, index) => loop.map((from, at) => {
        const to = loop[(at + 1) % loop.length]
        // The floor lies on the right of every side, going along it.
        const floorward = to.minus(from).normalized!.right
        return { from, to, floorward, other: index === 0 ? style.outside : style.hole }
    }))
    const edges = rings.flat()
    const landmarks = landmarksOf(shape, style, key)
    const sown = decorOf(shape, style, key, landmarks)
    const solid = recorded(gpu, painter => {
        top(painter, pictures(style.floor.top), shape.loops, style.floor.height)
        const around = [boxAround(shape, OUTSIDE_REACH), outline]
        top(painter, pictures(style.outside.top), around, style.outside.height)
        for(const hole of holes) top(painter, pictures(style.hole.top), [hole], style.hole.height)
        for(const edge of edges) side(painter, edge, style.floor, pictures)
        for(const each of sown){
            if(each.decor.style.pose === "stand") decoration(painter, each, pictures)
        }
        for(const each of landmarks) landmarkPicture(painter, each, "stand", pictures)
    })
    const flat = recorded(gpu, painter => {
        painter.setBlend("alpha")
        shape.loops.forEach((loop, index) => {
            contact(painter, pictures(style.floor.top), loop, rings[index], style.floor)
        })
        for(const edge of edges) rim(painter, edge, style.floor, pictures)
        for(const each of sown){
            if(each.decor.style.pose === "flat") decoration(painter, each, pictures)
        }
        for(const each of landmarks) landmarkPicture(painter, each, "flat", pictures)
    })
    const ghost = recorded(gpu, painter => {
        painter.setBlend("alpha")
        painter.setDepthTest("farther")
        top(painter, pictures(style.floor.top), shape.loops, style.floor.height)
    })
    return { solid, flat, ghost }
}

/** The relief of an arena, recorded once for its shape and its look, replayed each frame. */
export class ReliefScenery {


    /**
     * The models of a shape in a look, none while a picture of it is missing.
     *
     * @param find - The picture of a key, none while it is not loaded.
     */
    public models(
        gpu: Gpu, shape: ArenaShape, style: ReliefStyle, key: string, find: (key: string) => Sprite|null,
    ): ReliefModels|null {
        const held = this.#held
        if(held?.shape === shape && held.style === style) return held.models
        const found = new Map<string, Sprite>()
        const tiles = tileKeys(style)
        for(const each of picturesOf(style)){
            const picture = find(each)
            if(!picture) return null
            found.set(each, tiles.has(each) ? tileOf(picture) : picture)
        }
        this.dispose()
        const models = reliefModels(gpu, shape, style, key, each => found.get(each)!)
        this.#held = { shape, style, models }
        return models
    }

    /**
     * Lay the opaque part of it, the plane of the ground placed in pixels.
     */
    public drawSolid(painter: Painter, models: ReliefModels, left: number, top: number, meter: number): void {
        this.#placed(painter, left, top, meter, () => {
            painter.setTint(this.#tint.set(1, 1, 1, 1))
            painter.multiModel(models.solid)
        })
    }

    /** Lay what is blended over it, then the floor showing through what stands before it. */
    public drawOver(painter: Painter, models: ReliefModels, left: number, top: number, meter: number): void {
        this.#placed(painter, left, top, meter, () => {
            painter.setTint(this.#tint.set(1, 1, 1, 1))
            painter.multiModel(models.flat)
            painter.setTint(this.#tint.set(1, 1, 1, GHOST_ALPHA))
            painter.multiModel(models.ghost)
        })
    }

    /** Free its models: they are recorded again if drawn again. */
    public dispose(): void {
        const held = this.#held
        if(!held) return
        held.models.solid.dispose()
        held.models.flat.dispose()
        held.models.ghost.dispose()
        this.#held = null
    }


    #held: { shape: ArenaShape, style: ReliefStyle, models: ReliefModels }|null = null
    readonly #placing = new Mat4()
    readonly #tint = new Color()

    /** Draw in meters of the arena, heights included. */
    #placed(painter: Painter, left: number, top: number, meter: number, draw: () => void): void {
        painter.push()
        painter.transform(this.#placing.identity().translate(left, top).scale(meter, meter, meter))
        draw()
        painter.pop()
    }
}
