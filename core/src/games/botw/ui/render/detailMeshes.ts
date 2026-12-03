import { BILLBOARD_AXIS } from "../../../../engine/gpu"
import { hash32, hashCell } from "../../../../engine/math"
import type { MeshBuilder } from "../../../../engine/gpu"
import { CHUNK_CELLS } from "../../sim/world/ChunkTerrain"
import type { Biome, ChunkTerrain } from "../../sim/world/ChunkTerrain"
import { addDetail } from "../models/details"
import type { DetailKind } from "../models/details"
import { BUSH_IMPOSTOR, flowerImpostor, grassImpostor } from "../models/impostors"
import type { ImpostorBounds } from "../models/impostors"
import { addBillboard } from "./billboardMeshes"
import type { BillboardStyle } from "./billboardMeshes"

/** How many spots are tried in a chunk. */
const ATTEMPTS = 2400

/** The chances of a spot holding each kind, by biome; what is left holds nothing. */
const CHANCES: Readonly<Partial<Record<Biome, Readonly<Partial<Record<DetailKind, number>>>>>> = {
    meadow: { grass: 0.55, flower: 0.12, pebble: 0.04, bush: 0.02 },
    forest: { grass: 0.3, bush: 0.08, pebble: 0.04, flower: 0.03 },
    hills: { grass: 0.4, pebble: 0.1, flower: 0.04, bush: 0.02 },
    beach: { reed: 0.12, pebble: 0.1 },
    desert: { pebble: 0.08, twig: 0.05 },
    rock: { pebble: 0.2 },
    snow: { pebble: 0.03 },
}

/** The impostor of each kind seen farther as a billboard; the others are not seen so far. */
const IMPOSTOR_OF: Readonly<Partial<Record<DetailKind, (variant: number) => number>>> = {
    grass: grassImpostor,
    flower: flowerImpostor,
    bush: () => BUSH_IMPOSTOR,
}

/** Small things turn around their foot, leaning toward an eye above, and sway. */
const DETAIL_BILLBOARD: BillboardStyle = { mode: BILLBOARD_AXIS, tilt: 0.5, sway: true }

/** A small thing where it stands. */
interface DetailSpot {
    readonly kind: DetailKind
    readonly x: number
    readonly y: number
    readonly z: number
    readonly scale: number
    readonly yaw: number
    readonly variant: number
}

/**
 * Add the small things of a chunk to a builder: tufts of grass, flowers, pebbles, bushes, reeds and twigs,
 * the same each time from the seed.
 *
 * @remarks
 * They are many and tiny, so they are only drawn near the player, with a few triangles each, and they
 * leave the builder's transform as the identity.
 *
 * @returns How many were added.
 */
export function addDetails(
    builder: MeshBuilder, terrain: ChunkTerrain, seed: number,
    blocked: (x: number, y: number) => boolean = () => false,
): number {
    let count = 0
    forEachDetail(terrain, seed, blocked, spot => {
        builder.transform.identity().translate(spot.x, spot.y, spot.z)
        builder.transform.rotateZ(spot.yaw).scale(spot.scale, spot.scale, spot.scale)
        addDetail(builder, spot.kind, spot.variant)
        count++
    })
    builder.transform.identity()
    return count
}

/**
 * Add the small things of a chunk seen farther, as {@link addDetails} places them, each a billboard of its
 * impostor: grass, flowers and bushes only, the others too small to show.
 *
 * @returns How many were added.
 */
export function addDetailBillboards(
    builder: MeshBuilder, terrain: ChunkTerrain, seed: number, impostors: readonly ImpostorBounds[],
    blocked: (x: number, y: number) => boolean = () => false,
): number {
    let count = 0
    forEachDetail(terrain, seed, blocked, spot => {
        const impostorOf = IMPOSTOR_OF[spot.kind]
        if(!impostorOf) return
        const impostor = impostorOf(spot.variant)
        addBillboard(builder, spot, impostor, impostors[impostor]!, DETAIL_BILLBOARD)
        count++
    })
    return count
}

/** Visit the small things of a chunk, the same each time from the seed. */
function forEachDetail(
    terrain: ChunkTerrain, seed: number, blocked: (x: number, y: number) => boolean,
    visit: (spot: DetailSpot) => void,
): void {
    const { cx, cy, originX, originY } = terrain
    const base = hash32(seed, cx, cy, 977)
    for(let attempt = 0; attempt < ATTEMPTS; attempt++){
        const x = originX + hashCell(base, attempt, 0, 2) * CHUNK_CELLS
        const y = originY + hashCell(base, attempt, 1, 2) * CHUNK_CELLS
        const chances = CHANCES[terrain.biomeOf(Math.round(x - originX), Math.round(y - originY))]
        if(!chances) continue
        const kind = pick(chances, hashCell(base, attempt, 2, 2))
        if(!kind || blocked(x, y)) continue
        const variant = hashCell(base, attempt, 3, 2)
        visit({
            kind,
            x,
            y,
            z: terrain.heightAt(x, y) - 0.05,
            scale: 0.7 + 0.6 * hashCell(base, attempt, 4, 2),
            yaw: variant * 2 * Math.PI,
            variant,
        })
    }
}

/** The kind a number from 0 to 1 falls on, or none. */
function pick(chances: Readonly<Partial<Record<DetailKind, number>>>, roll: number): DetailKind | null {
    let sum = 0
    for(const [kind, chance] of Object.entries(chances) as [DetailKind, number][]){
        sum += chance
        if(roll < sum) return kind
    }
    return null
}
