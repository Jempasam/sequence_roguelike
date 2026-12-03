import { Color } from "../../../../engine/math"
import type { MeshBuilder } from "../../../../engine/gpu"
import { MATERIALS, surfaceOf } from "../textures/patterns"
import { card, Template, TemplateCache } from "./Template"
import type { Vec } from "./Template"

/** A small thing on the ground, drawn only up close, which nothing collides with. */
export type DetailKind = "grass" | "flower" | "pebble" | "bush" | "reed" | "twig"

/** How many tints of grass there are: each has its impostor. */
export const GRASS_TINTS = 3

/** How many colors of petals there are: each has its impostor. */
export const PETAL_COLORS = 4

const GRASS = [new Color(0.35, 0.6, 0.2), new Color(0.45, 0.66, 0.24), new Color(0.3, 0.5, 0.18)]
const PETALS = [
    new Color(0.95, 0.9, 0.3), new Color(0.9, 0.35, 0.4),
    new Color(0.95, 0.95, 0.95), new Color(0.6, 0.5, 0.9),
]
const STEM = new Color(0.3, 0.55, 0.2)
const PEBBLE = new Color(1, 1, 1)
const BLADES = -(surfaceOf("grassBlades") + 1)
const LEAVES = -(surfaceOf("leaves") + 1)
const ROCK = surfaceOf("rock") + 1
const LEAF_METRES = MATERIALS[surfaceOf("leaves")].metres
const REED = new Color(0.55, 0.6, 0.32)
const TWIG = new Color(0.45, 0.35, 0.22)

const CACHE = new TemplateCache<string>(key => {
    const [kind, variant] = key.split(":")
    return new Template(builder => addDetail(builder, kind as DetailKind, Number(variant)))
})

/** The shape of a small thing of a variant, at the origin, built once: what its impostor is baked from. */
export function detailTemplate(kind: DetailKind, variant: number): Template {
    return CACHE.get(`${kind}:${variant}`)
}

/** Add one small thing at the origin of the builder's transform. */
export function addDetail(builder: MeshBuilder, kind: DetailKind, variant: number): void {
    switch(kind){
        case "grass": {
            // Two crossed cards of blades, swaying, leaning their normal up so they light as the ground.
            const tint = GRASS[Math.floor(variant * GRASS_TINTS)]
            const color: Vec = [tint.r / 0.4, tint.g / 0.66, tint.b / 0.24]
            const half = 0.45 + variant * 0.2
            const tall = 0.32 + variant * 0.2
            const u = variant * 4
            builder.surface = BLADES
            card(builder, [0, 0, tall], [half, 0, 0], [0, 0, tall], [0, 0, 1], [u, 0, u + half * 2, 1], color)
            card(builder, [0, 0, tall], [0, half, 0], [0, 0, tall], [0, 0, 1], [u, 0, u + half * 2, 1], color)
            builder.surface = 0
            return
        }
        case "flower":
            builder.cylinder(0.03, 0.03, 0.35, 3, STEM, false)
            builder.box(-0.08, -0.08, 0.32, 0.08, 0.08, 0.4, PETALS[Math.floor(variant * PETAL_COLORS)])
            return
        case "pebble":
            builder.transform.scale(1.3, 1, 0.6)
            builder.surface = ROCK
            builder.sphere(0.15 + variant * 0.15, 5, 3, PEBBLE)
            builder.surface = 0
            return
        case "bush": {
            // A small mound of crossed cards of leaves.
            builder.surface = LEAVES
            const s = 0.6
            const span = 2 * s / LEAF_METRES
            for(const turn of [0, Math.PI / 3, 2 * Math.PI / 3]){
                const c = Math.cos(turn) * s
                const d = Math.sin(turn) * s
                card(builder, [0, 0, 0.45], [c, d, 0], [0, 0, 0.5], [0, 0, 1], [0, 0, span, span], [1, 1, 1])
            }
            card(builder, [0, 0, 0.55], [s, 0, 0], [0, s, 0], [0, 0, 1], [0, 0, span, span], [1, 1, 1])
            builder.surface = 0
            return
        }
        case "reed":
            builder.cylinder(0.04, 0, 1.1 + variant * 0.5, 3, REED, false)
            builder.transform.translate(0.12, 0.05, 0)
            builder.cylinder(0.04, 0, 0.9, 3, REED, false)
            return
        case "twig":
            builder.box(-0.4, -0.03, 0, 0.4, 0.03, 0.05, TWIG)
            return
    }
}
