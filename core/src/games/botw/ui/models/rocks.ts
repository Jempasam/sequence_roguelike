import type { MeshBuilder } from "../../../../engine/gpu"
import { surfaceOf } from "../textures/patterns"
import { random, Template, TemplateCache } from "./Template"

/** How many shapes of rock are made. */
export const ROCK_VARIANTS = 6

const ROCK = surfaceOf("rock") + 1

/** How finely a rock is built: a sphere cut twice, once, or the bare icosahedron. */
export type RockDetail = 0 | 1 | 2

const CACHE = new TemplateCache<number>(key => new Template(builder => {
    buildRock(builder, key % ROCK_VARIANTS, Math.floor(key / ROCK_VARIANTS) as RockDetail)
}))

/** The shape of a rock, built once per variant and detail. */
export function rockTemplate(variant: number, detail: RockDetail): Template {
    const index = Math.min(ROCK_VARIANTS - 1, Math.floor(variant * ROCK_VARIANTS))
    return CACHE.get(index + detail * ROCK_VARIANTS)
}

/**
 * A boulder: a sphere of triangles subdivided from an icosahedron, its radius bumped by a few waves in
 * random directions, flattened and sunk into the ground. Its texture is laid by the place of each vertex.
 */
function buildRock(builder: MeshBuilder, variant: number, detail: RockDetail): void {
    const seed = 3000 + variant
    const { points, faces } = icosphere(2 - detail)
    const waves = Array.from({ length: 5 }, (_, i) => {
        const theta = random(seed, i * 3) * 2 * Math.PI
        const z = random(seed, i * 3 + 1) * 2 - 1
        const r = Math.sqrt(1 - z * z)
        return { x: Math.cos(theta) * r, y: Math.sin(theta) * r, z, phase: random(seed, i * 3 + 2) * 6.3 }
    })
    const radiusOf = (x: number, y: number, z: number): number => {
        let bump = 0
        waves.forEach((wave, i) => {
            const frequency = 1.5 + i * 1.3
            bump += Math.sin((x * wave.x + y * wave.y + z * wave.z) * frequency + wave.phase) / (1 + i * 0.8)
        })
        return 1 + bump * 0.12
    }
    const stretch = [
        1.1 + random(seed, 20) * 0.4, 0.9 + random(seed, 21) * 0.3, 0.55 + random(seed, 22) * 0.25,
    ]
    const placed = points.map(([x, y, z]) => {
        const r = radiusOf(x, y, z)
        return [x * r * stretch[0], y * r * stretch[1], z * r * stretch[2] - 0.15] as const
    })
    // Smooth normals, the sum of the faces around each vertex, the stone's texture bringing the detail.
    const normals = placed.map(() => [0, 0, 0])
    for(const [a, b, c] of faces){
        const [pa, pb, pc] = [placed[a], placed[b], placed[c]]
        const ux = pb[0] - pa[0]
        const uy = pb[1] - pa[1]
        const uz = pb[2] - pa[2]
        const vx = pc[0] - pa[0]
        const vy = pc[1] - pa[1]
        const vz = pc[2] - pa[2]
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
        for(const index of [a, b, c]) for(let k = 0; k < 3; k++) normals[index][k] += n[k]
    }
    builder.surface = ROCK
    builder.transform.identity()
    const base = builder.begin(placed.length)
    placed.forEach((p, i) => {
        const [nx, ny, nz] = normals[i]
        // Laid on two slanted planes, so neither the top nor the sides stretch it, and no seam shows.
        const u = (p[0] + p[1] * 0.6) * 1.4
        const v = (p[2] + p[1] * 0.5 - p[0] * 0.3) * 1.4
        builder.point(p[0], p[1], p[2], nx, ny, nz, u, v, 0.95, 0.93, 0.9, 1)
    })
    for(const [a, b, c] of faces) builder.triangle(base + a, base + b, base + c)
    builder.surface = 0
}

/** A unit sphere of triangles: an icosahedron, each face cut in four `levels` times. */
type Triple = [number, number, number]

function icosphere(levels: number): { points: Triple[], faces: Triple[] } {
    const t = (1 + Math.sqrt(5)) / 2
    const points: [number, number, number][] = [
        [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
        [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ].map(([x, y, z]) => normalize(x, y, z))
    let faces: [number, number, number][] = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2],
        [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11],
        [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ]
    for(let level = 0; level < levels; level++){
        const middles = new Map<string, number>()
        const middle = (a: number, b: number): number => {
            const key = a < b ? `${a}:${b}` : `${b}:${a}`
            let index = middles.get(key)
            if(index === undefined){
                const [ax, ay, az] = points[a]
                const [bx, by, bz] = points[b]
                index = points.push(normalize(ax + bx, ay + by, az + bz)) - 1
                middles.set(key, index)
            }
            return index
        }
        faces = faces.flatMap(([a, b, c]) => {
            const ab = middle(a, b)
            const bc = middle(b, c)
            const ca = middle(c, a)
            return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]] as [number, number, number][]
        })
    }
    return { points, faces }
}

function normalize(x: number, y: number, z: number): [number, number, number] {
    const length = Math.hypot(x, y, z)
    return [x / length, y / length, z / length]
}
