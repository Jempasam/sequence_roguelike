import { Color } from "../../../../engine/math"
import type { MeshBuilder } from "../../../../engine/gpu"
import { MATERIALS, surfaceOf } from "../textures/patterns"
import { card, random, Template, TemplateCache, unit } from "./Template"
import type { Vec } from "./Template"

/** The sorts of trees. */
export type Species = "conifer" | "broadleaf"

/** How many shapes of each species are made: each tree takes the one its variant falls on. */
export const TREE_VARIANTS = 6

/**
 * How finely a tree is built: branches and many cards up close, fewer and bigger cards farther, and a
 * handful of flat ones beyond.
 */
export type TreeDetail = 0 | 1 | 2

/** The figures of each detail, finest first. */
const CONIFER_WHORLS = [10, 5, 3]
const CONIFER_BRANCHES = [5, 3, 3]
const CONIFER_TRUNK_SIDES = [7, 5, 4]
const BROADLEAF_TRUNK_SIDES = [8, 5, 4]
const BROADLEAF_BUNCHES = [16, 7, 4]
const BROADLEAF_BUNCH_SIZE = [1.3, 2.1, 2.7]

const BARK = surfaceOf("bark") + 1
const NEEDLES = -(surfaceOf("needles") + 1)
const LEAVES = -(surfaceOf("leaves") + 1)
const NEEDLE_METRES = MATERIALS[surfaceOf("needles")].metres
const LEAF_METRES = MATERIALS[surfaceOf("leaves")].metres
const WHITE = new Color(1, 1, 1)

const CACHE = new TemplateCache<string>(key => {
    const [species, variant, detail] = key.split(":")
    return new Template(builder => {
        if(species === "conifer") buildConifer(builder, Number(variant), Number(detail) as TreeDetail)
        else buildBroadleaf(builder, Number(variant), Number(detail) as TreeDetail)
    })
})

/** The shape of a tree, built once per species, variant and detail. */
export function treeTemplate(species: Species, variant: number, detail: TreeDetail): Template {
    const index = Math.min(TREE_VARIANTS - 1, Math.floor(variant * TREE_VARIANTS))
    return CACHE.get(`${species}:${index}:${detail}`)
}

/**
 * A fir: a tapering trunk, then whorls of drooping branches, each two crossed cards of needles, shorter
 * toward the top.
 */
function buildConifer(builder: MeshBuilder, variant: number, detail: TreeDetail): void {
    const seed = 1000 + variant
    const height = 9 + random(seed, 0) * 5
    const radius = 2.4 + random(seed, 1) * 0.8
    const whorls = CONIFER_WHORLS[detail]
    const branches = CONIFER_BRANCHES[detail]
    const tint: Vec = [0.85 + random(seed, 2) * 0.2, 0.9 + random(seed, 3) * 0.15, 0.85]

    builder.surface = BARK
    builder.transform.identity()
    builder.cylinder(0.28, 0.04, height, CONIFER_TRUNK_SIDES[detail], WHITE, false)

    builder.surface = NEEDLES
    for(let k = 0; k < whorls; k++){
        const t = k / whorls
        const z = height * (0.18 + 0.78 * t)
        const reach = radius * Math.pow(1 - t, 0.85) + 0.4
        const turn = random(seed, 10 + k) * 2 * Math.PI
        for(let b = 0; b < branches; b++){
            const angle = turn + b / branches * 2 * Math.PI
            const dx = Math.cos(angle)
            const dy = Math.sin(angle)
            const droop = reach * 0.3
            const center: Vec = [dx * reach / 2, dy * reach / 2, z - droop / 2]
            const along: Vec = [dx * reach / 2, dy * reach / 2, -droop / 2]
            // Two cards along the branch, each leaning a third of a turn off the flat, so the bough has
            // some thickness from the side without showing a wall of needles.
            const width = reach * 0.34
            const tilted = (lean: number): Vec => [-dy * width * Math.cos(lean), dx * width * Math.cos(lean),
                width * Math.sin(lean)]
            const out = unit(dx, dy, 0.7)
            const span = reach / NEEDLE_METRES
            // The coarsest keeps one flat card a bough.
            if(detail === 2){
                card(builder, center, along, tilted(0), out, [0, 0, span, span * 0.68], tint)
                continue
            }
            card(builder, center, along, tilted(0.45), out, [0, 0, span, span * 0.68], tint)
            card(builder, center, along, tilted(-0.45), out, [0, 0, span, span * 0.68], tint)
        }
    }
    // The tip: two crossed cards.
    const tip: Vec = [0, 0, height - 0.6]
    card(builder, tip, [0.5, 0, 0], [0, 0, 0.9], [0, 0, 1], [0, 0, 0.6, 1.1], tint)
    card(builder, tip, [0, 0.5, 0], [0, 0, 0.9], [0, 0, 1], [0, 0, 0.6, 1.1], tint)
    builder.surface = 0
}

/**
 * A broadleaf tree: a short trunk splitting into a few limbs, and a rounded crown of bunches of leaves, each
 * three crossed cards, lit as the crown they make rather than as flat cards.
 */
function buildBroadleaf(builder: MeshBuilder, variant: number, detail: TreeDetail): void {
    const seed = 2000 + variant
    const trunk = 2.6 + random(seed, 0) * 1.6
    const crownZ = trunk + 2.4
    const crownR = 2.6 + random(seed, 1) * 1.2
    const crownH = 2.2 + random(seed, 2) * 0.8
    const tint: Vec = [0.85 + random(seed, 3) * 0.25, 0.9 + random(seed, 4) * 0.2, 0.8]

    builder.surface = BARK
    builder.transform.identity()
    builder.cylinder(0.34, 0.24, trunk, BROADLEAF_TRUNK_SIDES[detail], WHITE, false)
    if(detail === 0){
        const limbs = 3 + Math.floor(random(seed, 5) * 2)
        for(let i = 0; i < limbs; i++){
            const angle = i / limbs * 2 * Math.PI + random(seed, 6 + i)
            builder.transform.identity().translate(0, 0, trunk - 0.3).rotateZ(angle).rotateX(0.7)
            builder.cylinder(0.2, 0.07, 3, 5, WHITE, false)
        }
        builder.transform.identity()
    }

    builder.surface = LEAVES
    const bunches = BROADLEAF_BUNCHES[detail]
    const size = BROADLEAF_BUNCH_SIZE[detail]
    for(let i = 0; i < bunches; i++){
        // Spread over the crown, more of them toward its rim.
        const angle = random(seed, 20 + i) * 2 * Math.PI
        const r = Math.sqrt(0.25 + 0.75 * random(seed, 40 + i))
        const h = random(seed, 60 + i) * 2 - 1
        const cx = Math.cos(angle) * r * crownR * Math.sqrt(1 - h * h * 0.5)
        const cy = Math.sin(angle) * r * crownR * Math.sqrt(1 - h * h * 0.5)
        const cz = crownZ + h * crownH
        const out = unit(cx, cy, (cz - crownZ) + crownH * 0.6)
        const center: Vec = [cx, cy, cz]
        const span = (2 * size) / LEAF_METRES
        const uv = [0, 0, span, span] as const
        card(builder, center, [size, 0, 0], [0, size, 0], out, uv, tint)
        card(builder, center, [size, 0, 0], [0, 0, size], out, uv, tint)
        card(builder, center, [0, size, 0], [0, 0, size], out, uv, tint)
    }
    builder.surface = 0
}
