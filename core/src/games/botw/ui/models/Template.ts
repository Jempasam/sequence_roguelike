import { MeshBuilder, RAW_VERTEX_SIZE } from "../../../../engine/gpu"
import type { MeshPart } from "../../../../engine/gpu"

/**
 * A shape built once, in its own space, and copied wherever it stands: there is no instancing in WebGL 1, so
 * the objects of a chunk are merged, but each variant of a tree or a rock is only worked out once.
 */
export class Template {

    /** The geometry, as a builder leaves it. */
    public readonly parts: readonly MeshPart[]

    /** How many triangles a copy adds. */
    public readonly triangles: number

    constructor(build: (builder: MeshBuilder) => void){
        const builder = new MeshBuilder()
        build(builder)
        this.parts = builder.parts
        this.triangles = builder.triangleCount
    }


    /** Copy the shape into a builder, moved and turned by the builder's transform. */
    public stamp(builder: MeshBuilder): void {
        const surface = builder.surface
        for(const { vertices, data, indices } of this.parts){
            const count = vertices.length / RAW_VERTEX_SIZE
            const base = builder.begin(count)
            for(let i = 0; i < count; i++){
                const v = i * RAW_VERTEX_SIZE
                const d = i * 4
                builder.surface = data[d + 3]
                builder.point(
                    vertices[v], vertices[v + 1], vertices[v + 2], data[d], data[d + 1], data[d + 2],
                    vertices[v + 3], vertices[v + 4], vertices[v + 5], vertices[v + 6], vertices[v + 7],
                    vertices[v + 8],
                )
            }
            for(let i = 0; i < indices.length; i += 3){
                builder.triangle(base + indices[i], base + indices[i + 1], base + indices[i + 2])
            }
        }
        builder.surface = surface
    }
}

/** A cache of templates by a key, each built on its first use. */
export class TemplateCache<K> {

    constructor(build: (key: K) => Template){
        this.#build = build
    }


    public get(key: K): Template {
        let template = this.#templates.get(key)
        if(!template){
            template = this.#build(key)
            this.#templates.set(key, template)
        }
        return template
    }


    readonly #build: (key: K) => Template
    readonly #templates = new Map<K, Template>()
}

/**
 * Add a flat card, both of its faces showing the same picture: a quad around a center, `right` and `up`
 * being half its sides. Its texture spans `u0..u1` by `v0..v1`, and its normal is the one given, which for
 * foliage points out of the crown rather than off the card, so a crown lights as a volume.
 */
export function card(
    builder: MeshBuilder, center: Vec, right: Vec, up: Vec, normal: Vec,
    uv: readonly [number, number, number, number], tint: Vec,
): void {
    const [u0, v0, u1, v1] = uv
    const base = builder.begin(4)
    const [nx, ny, nz] = normal
    const [r, g, b] = tint
    const corner = (sr: number, su: number, u: number, v: number): void => {
        builder.point(
            center[0] + right[0] * sr + up[0] * su,
            center[1] + right[1] * sr + up[1] * su,
            center[2] + right[2] * sr + up[2] * su,
            nx, ny, nz, u, v, r, g, b, 1,
        )
    }
    corner(-1, -1, u0, v1)
    corner(1, -1, u1, v1)
    corner(1, 1, u1, v0)
    corner(-1, 1, u0, v0)
    builder.triangle(base, base + 1, base + 2)
    builder.triangle(base, base + 2, base + 3)
}

/** Three numbers: a point, a direction or a color. */
export type Vec = readonly [number, number, number]

/** A unit vector. */
export function unit(x: number, y: number, z: number): Vec {
    const length = Math.hypot(x, y, z) || 1
    return [x / length, y / length, z / length]
}

/** A random number from 0 to 1, from a seed and a counter: the same each time. */
export function random(seed: number, counter: number): number {
    let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(counter + 1, 0xc2b2ae35)
    h ^= h >>> 15
    h = Math.imul(h, 0x2c1b3c6d)
    h ^= h >>> 12
    h = Math.imul(h, 0x297a2d39)
    h ^= h >>> 15
    return (h >>> 0) / 4294967296
}
