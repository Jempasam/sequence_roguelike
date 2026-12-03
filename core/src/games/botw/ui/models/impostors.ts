import { RAW_VERTEX_SIZE } from "../../../../engine/gpu"
import type { PixelData } from "../../../../engine/image"
import { ATLAS_CELL, ATLAS_CONTENT, ATLAS_PAD, ATLAS_SIZE, ATLAS_TILES } from "../textures/MaterialAtlas"
import type { House } from "../../sim/town/Town"
import { MATERIALS } from "../textures/patterns"
import { cactusTemplate } from "./cactus"
import { detailTemplate, GRASS_TINTS, PETAL_COLORS } from "./details"
import { ROCK_VARIANTS, rockTemplate } from "./rocks"
import type { Template } from "./Template"
import { houseTemplate, villagerTemplate, wallImpostorTemplate } from "./town"
import { TREE_VARIANTS, treeTemplate } from "./trees"

/** How many views of each shape are baked, evenly around it. */
export const IMPOSTOR_VIEWS = 8

/** The side of the picture of a view, in texels. */
export const IMPOSTOR_FRAME = 128

/** The empty margin inside a frame, in texels, so the smaller mipmaps of a view do not bleed into another. */
export const IMPOSTOR_INSET = 6

/** The frames of the atlas on a side. */
export const IMPOSTOR_FRAMES = 16

/** The side of the atlas, in texels. */
export const IMPOSTOR_SIZE = IMPOSTOR_FRAME * IMPOSTOR_FRAMES

/**
 * The houses that have an impostor: a small one, a broad one and one of two floors. A house is seen as the
 * one nearest it, scaled to its width.
 */
export const HOUSE_SHAPES = [
    { width: 6, depth: 5, floors: 1, variant: 0.1 },
    { width: 10, depth: 7, floors: 1, variant: 0.4 },
    { width: 8, depth: 6, floors: 2, variant: 0.7 },
] as const

/** The shapes that have an impostor, in the order of their index. */
const SOURCES: readonly (() => Template)[] = [
    ...Array.from({ length: TREE_VARIANTS }, (_, i) => () => treeTemplate("conifer", (i + 0.5) / TREE_VARIANTS, 0)),
    ...Array.from({ length: TREE_VARIANTS }, (_, i) => () => treeTemplate("broadleaf", (i + 0.5) / TREE_VARIANTS, 0)),
    ...Array.from({ length: ROCK_VARIANTS }, (_, i) => () => rockTemplate((i + 0.5) / ROCK_VARIANTS, 0)),
    () => cactusTemplate(0),
    ...Array.from({ length: GRASS_TINTS }, (_, i) => () => detailTemplate("grass", (i + 0.5) / GRASS_TINTS)),
    ...Array.from({ length: PETAL_COLORS }, (_, i) => () => detailTemplate("flower", (i + 0.5) / PETAL_COLORS)),
    () => detailTemplate("bush", 0.5),
    ...HOUSE_SHAPES.map(shape => () => houseTemplate(shape, "outside")),
    () => wallImpostorTemplate(),
    () => villagerTemplate(0),
]

/** The index of the impostor of a fir or a broadleaf tree of a variant, as `treeTemplate` takes it. */
export function treeImpostor(conifer: boolean, variant: number): number {
    return (conifer ? 0 : TREE_VARIANTS) + Math.min(TREE_VARIANTS - 1, Math.floor(variant * TREE_VARIANTS))
}

/** The index of the impostor of a rock of a variant, as `rockTemplate` takes it. */
export function rockImpostor(variant: number): number {
    return 2 * TREE_VARIANTS + Math.min(ROCK_VARIANTS - 1, Math.floor(variant * ROCK_VARIANTS))
}

/** The index of the impostor of a cactus. */
export const CACTUS_IMPOSTOR = 2 * TREE_VARIANTS + ROCK_VARIANTS

/** The index of the impostor of a tuft of grass of a variant. */
export function grassImpostor(variant: number): number {
    return CACTUS_IMPOSTOR + 1 + Math.min(GRASS_TINTS - 1, Math.floor(variant * GRASS_TINTS))
}

/** The index of the impostor of a flower of a variant. */
export function flowerImpostor(variant: number): number {
    return CACTUS_IMPOSTOR + 1 + GRASS_TINTS + Math.min(PETAL_COLORS - 1, Math.floor(variant * PETAL_COLORS))
}

/** The index of the impostor of a bush. */
export const BUSH_IMPOSTOR = CACTUS_IMPOSTOR + 1 + GRASS_TINTS + PETAL_COLORS

/** The index of the impostor of a house, and the scale it is drawn at. */
export function houseImpostor(house: Pick<House, "width" | "floors">): { impostor: number, scale: number } {
    const index = house.floors > 1 ? 2 : house.width > 7 ? 1 : 0
    return { impostor: BUSH_IMPOSTOR + 1 + index, scale: house.width / HOUSE_SHAPES[index]!.width }
}

/** The index of the impostor of a piece of rampart: a front view of it, stretched along the piece. */
export const WALL_IMPOSTOR = BUSH_IMPOSTOR + 1 + HOUSE_SHAPES.length

/** The index of the impostor of a person. */
export const VILLAGER_IMPOSTOR = WALL_IMPOSTOR + 1

/** How many impostors there are. */
export const IMPOSTOR_COUNT = SOURCES.length

/** Where a baked shape stands in its frames, at scale 1. */
export interface ImpostorBounds {
    /** Half the width of a frame, in metres: the farthest the shape reaches from its axis. */
    readonly halfWidth: number

    /** The height of the bottom of a frame above the foot of the shape, and the height of a frame. */
    readonly bottom: number
    readonly height: number
}

/** The baked impostors: the pictures of every view, and where each shape stands in them. */
export interface Impostors {
    /** The colors in sRGB, and the coverage in the alpha. */
    readonly albedo: PixelData

    /** The normals of the shape, in its own space, `n * 0.5 + 0.5`, and the coverage in the alpha. */
    readonly normal: PixelData

    /** By index of impostor. */
    readonly bounds: readonly ImpostorBounds[]
}

/**
 * Paint the impostors: each shape seen from {@link IMPOSTOR_VIEWS} headings, level, without perspective, on
 * the CPU, from the albedo of the atlas of materials.
 *
 * @remarks
 * View `k` looks at the shape from the heading `k × 2π / views`, from `+x` toward `+y`: the eye stands that
 * way of it, and the right of the picture is the left turn of that heading. Frame `index × views + k` holds
 * it, in rows of {@link IMPOSTOR_FRAMES}. A shape fills its frames from its farthest reach on each side and
 * from its lowest point to its highest, the same in every view.
 *
 * @param atlas - The albedo of the atlas of materials, as `paintAtlas` gives it.
 */
export function bakeImpostors(atlas: PixelData): Impostors {
    const albedo = new Uint8Array(IMPOSTOR_SIZE * IMPOSTOR_SIZE * 4)
    const normal = new Uint8Array(IMPOSTOR_SIZE * IMPOSTOR_SIZE * 4)
    const depth = new Float32Array(IMPOSTOR_FRAME * IMPOSTOR_FRAME)
    const bounds = SOURCES.map((source, index) => {
        const template = source()
        const box = boundsOf(template)
        for(let view = 0; view < IMPOSTOR_VIEWS; view++){
            const frame = index * IMPOSTOR_VIEWS + view
            const frameX = (frame % IMPOSTOR_FRAMES) * IMPOSTOR_FRAME
            const frameY = Math.floor(frame / IMPOSTOR_FRAMES) * IMPOSTOR_FRAME
            depth.fill(-Infinity)
            const angle = view / IMPOSTOR_VIEWS * 2 * Math.PI
            const target = {
                albedo, normal, depth, frameX, frameY, atlas,
                frame: IMPOSTOR_FRAME, inset: IMPOSTOR_INSET, size: IMPOSTOR_SIZE,
            }
            paintView(template, box, Math.cos(angle), Math.sin(angle), target)
        }
        return box
    })
    return {
        albedo: { width: IMPOSTOR_SIZE, height: IMPOSTOR_SIZE, data: albedo },
        normal: { width: IMPOSTOR_SIZE, height: IMPOSTOR_SIZE, data: normal },
        bounds,
    }
}

/** Where a view is painted. */
interface Target {
    readonly albedo: Uint8Array
    readonly normal: Uint8Array
    readonly depth: Float32Array
    readonly frameX: number
    readonly frameY: number
    readonly atlas: PixelData

    /** The side of a frame, the margin left within it, and the width of the pictures, in texels. */
    readonly frame: number
    readonly inset: number
    readonly size: number
}

/** The views of one shape painted in pictures of their own: the town impostors, baked as they come near. */
export interface ViewTarget {
    readonly albedo: Uint8Array
    readonly normal: Uint8Array

    /** The width of the pictures, the side of a frame, and the margin left within it, in texels. */
    readonly size: number
    readonly frame: number
    readonly inset: number
}

/**
 * The views of a shape baked one at a time, in a row of frames of pictures of their own, as
 * {@link bakeImpostors} paints them: a large shape takes a while, so it is spread over several frames of the
 * game.
 */
export class ViewBake {

    /** Where the shape stands in its frames. */
    public readonly bounds: ImpostorBounds

    /**
     * @param atlas - The albedo of the atlas of materials.
     */
    constructor(
        private readonly template: Template, private readonly atlas: PixelData,
        public readonly target: ViewTarget,
    ){
        this.bounds = boundsOf(template)
        this.#depth = new Float32Array(target.frame * target.frame)
    }


    /** Are all its views painted? */
    get done(): boolean { return this.#view >= IMPOSTOR_VIEWS }

    /** Paint the next view, if any is left. */
    public step(): void {
        if(this.done) return
        this.#depth.fill(-Infinity)
        const angle = this.#view / IMPOSTOR_VIEWS * 2 * Math.PI
        const frameX = this.#view * this.target.frame
        const at = { ...this.target, depth: this.#depth, frameX, frameY: 0, atlas: this.atlas }
        paintView(this.template, this.bounds, Math.cos(angle), Math.sin(angle), at)
        this.#view++
    }


    readonly #depth: Float32Array
    #view = 0
}

/** A vertex of a template, read for painting. */
interface Corner {
    x: number
    y: number
    depth: number
    u: number
    v: number
    r: number
    g: number
    b: number
    nx: number
    ny: number
    nz: number
}

function boundsOf(template: Template): ImpostorBounds {
    let reach = 0
    let low = Infinity
    let high = -Infinity
    for(const { vertices } of template.parts){
        for(let i = 0; i < vertices.length; i += RAW_VERTEX_SIZE){
            reach = Math.max(reach, Math.hypot(vertices[i], vertices[i + 1]))
            low = Math.min(low, vertices[i + 2])
            high = Math.max(high, vertices[i + 2])
        }
    }
    return { halfWidth: reach, bottom: low, height: high - low }
}

/** Paint one view of a shape, the eye toward `(dx, dy)` of it. */
function paintView(template: Template, box: ImpostorBounds, dx: number, dy: number, target: Target): void {
    const span = target.frame - 2 * target.inset
    const top = box.bottom + box.height
    const corner = (vertices: number[], data: number[], i: number): Corner => {
        const v = i * RAW_VERTEX_SIZE
        const d = i * 4
        const x = vertices[v]
        const y = vertices[v + 1]
        const z = vertices[v + 2]
        const side = -dy * x + dx * y
        return {
            x: target.inset + (side + box.halfWidth) / (2 * box.halfWidth) * span,
            y: target.inset + (top - z) / box.height * span,
            depth: dx * x + dy * y,
            u: vertices[v + 3], v: vertices[v + 4],
            r: vertices[v + 5], g: vertices[v + 6], b: vertices[v + 7],
            nx: data[d], ny: data[d + 1], nz: data[d + 2],
        }
    }
    for(const { vertices, data, indices } of template.parts){
        for(let t = 0; t < indices.length; t += 3){
            const surface = data[indices[t] * 4 + 3]
            paintTriangle(
                corner(vertices, data, indices[t]), corner(vertices, data, indices[t + 1]),
                corner(vertices, data, indices[t + 2]), surface, target,
            )
        }
    }
}

/** Paint a triangle, both of its faces, keeping the nearest texel. */
function paintTriangle(a: Corner, b: Corner, c: Corner, surface: number, target: Target): void {
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
    if(Math.abs(area) < 1e-9) return
    const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)))
    const maxX = Math.min(target.frame - 1, Math.ceil(Math.max(a.x, b.x, c.x)))
    const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)))
    const maxY = Math.min(target.frame - 1, Math.ceil(Math.max(a.y, b.y, c.y)))
    const tile = Math.abs(surface) - 1
    const material = tile >= 0 ? MATERIALS[tile] : null
    for(let py = minY; py <= maxY; py++){
        for(let px = minX; px <= maxX; px++){
            const x = px + 0.5
            const y = py + 0.5
            const wa = ((b.x - x) * (c.y - y) - (b.y - y) * (c.x - x)) / area
            const wb = ((c.x - x) * (a.y - y) - (c.y - y) * (a.x - x)) / area
            const wc = 1 - wa - wb
            if(wa < 0 || wb < 0 || wc < 0) continue
            const depth = a.depth * wa + b.depth * wb + c.depth * wc
            const at = py * target.frame + px
            if(depth <= target.depth[at]) continue
            let r = a.r * wa + b.r * wb + c.r * wc
            let g = a.g * wa + b.g * wb + c.g * wc
            let bl = a.b * wa + b.b * wb + c.b * wc
            if(material){
                const u = (a.u * wa + b.u * wb + c.u * wc) / material.metres
                const v = (a.v * wa + b.v * wb + c.v * wc) / material.metres
                const texel = atlasTexel(target.atlas, tile, u, v)
                if(material.cutout && texel[3] < 128) continue
                r *= texel[0] / 255
                g *= texel[1] / 255
                bl *= texel[2] / 255
            }
            target.depth[at] = depth
            let nx = a.nx * wa + b.nx * wb + c.nx * wc
            let ny = a.ny * wa + b.ny * wb + c.ny * wc
            let nz = a.nz * wa + b.nz * wb + c.nz * wc
            const length = Math.hypot(nx, ny, nz) || 1
            nx /= length
            ny /= length
            nz /= length
            const out = ((target.frameY + py) * target.size + target.frameX + px) * 4
            target.albedo[out] = byte(r)
            target.albedo[out + 1] = byte(g)
            target.albedo[out + 2] = byte(bl)
            target.albedo[out + 3] = 255
            target.normal[out] = byte(nx * 0.5 + 0.5)
            target.normal[out + 1] = byte(ny * 0.5 + 0.5)
            target.normal[out + 2] = byte(nz * 0.5 + 0.5)
            target.normal[out + 3] = 255
        }
    }
}

const TEXEL = [0, 0, 0, 0]

/** The texel of a tile of the atlas at coordinates that wrap inside it, as the shaders read it. */
function atlasTexel(atlas: PixelData, tile: number, u: number, v: number): number[] {
    const left = (tile % ATLAS_TILES) * ATLAS_CELL + ATLAS_PAD
    const top = Math.floor(tile / ATLAS_TILES) * ATLAS_CELL + ATLAS_PAD
    const x = left + Math.min(ATLAS_CONTENT - 1, Math.floor((u - Math.floor(u)) * ATLAS_CONTENT))
    const y = top + Math.min(ATLAS_CONTENT - 1, Math.floor((v - Math.floor(v)) * ATLAS_CONTENT))
    const at = (y * ATLAS_SIZE + x) * 4
    for(let i = 0; i < 4; i++) TEXEL[i] = atlas.data[at + i]
    return TEXEL
}

/**
 * The mean color of the crowns of the trees as their impostors have them, from 0 to 1: the upper half of
 * every frame of a tree, where it is opaque. A roof of a forest takes it, to look as its trees from afar.
 */
export function crownColor(albedo: PixelData): [number, number, number] {
    const sum = [0, 0, 0]
    let count = 0
    for(let frame = 0; frame < 2 * TREE_VARIANTS * IMPOSTOR_VIEWS; frame++){
        const frameX = (frame % IMPOSTOR_FRAMES) * IMPOSTOR_FRAME
        const frameY = Math.floor(frame / IMPOSTOR_FRAMES) * IMPOSTOR_FRAME
        for(let y = frameY; y < frameY + IMPOSTOR_FRAME / 2; y++){
            for(let x = frameX; x < frameX + IMPOSTOR_FRAME; x++){
                const i = (y * albedo.width + x) * 4
                if(albedo.data[i + 3]! < 128) continue
                for(let c = 0; c < 3; c++) sum[c]! += albedo.data[i + c]! / 255
                count++
            }
        }
    }
    return [sum[0]! / count, sum[1]! / count, sum[2]! / count]
}

function byte(value: number): number {
    return Math.max(0, Math.min(255, Math.round(value * 255)))
}
