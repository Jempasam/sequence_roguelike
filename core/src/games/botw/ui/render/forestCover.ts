import type { Material } from "../../../../engine/gpu"
import { forestSourceOf } from "../../sim/forest/ForestSource"
import { LEVELS } from "../../sim/layers/Level"
import { TREE } from "../../sim/objects/ObjectKinds"
import type { WorldGenerator } from "../../sim/world/WorldGenerator"
import type { ImpostorBounds } from "../models/impostors"
import { TREE_VARIANTS } from "../models/trees"
import { LEFT_REACH, TREE_GROUND } from "./FarObjectRenderer"
import type { HorizonCover } from "./HorizonRenderer"

/** The least density a cell of a ring is roofed from: sparser, its few trees would not show at all. */
export const MIN_COVER_DENSITY = 0.02

/**
 * How many times a cell of a ring the cell of the level it reads is wide at least: the horizon draws the
 * massifs and above, the forests one by one being the far chunks'.
 */
const READ_COARSER = 4

/** What the cover and the impostors are, for {@link forestCover}. */
export interface ForestCoverLooks {
    readonly cover: Material

    /** Where each shape stands in its impostor, the trees first. */
    readonly impostors: readonly ImpostorBounds[]
}

/**
 * The level of the simulation a ring of the horizon reads the trees of: the finest whose cells are at least
 * {@link READ_COARSER} cells of the ring wide, from L2 to the one below the world.
 */
export function levelForStep(step: number): number {
    let level = 2
    while(level < LEVELS.length - 2 && LEVELS[level]!.size < step * READ_COARSER) level++
    return level
}

/**
 * The forests out to the horizon, beyond the forests drawn one by one: as the simulation has them, the trees
 * each cell of a level declares over its area, as a roof as dense as they are.
 *
 * @remarks
 * The roof stands at the mean height of a tree. A sparse one is thinned by the shader, its crowns smaller
 * than a pixel so far: it gives the mean of crowns and ground, never a few big trees scattered. A cell
 * within the far chunks, around the center of the ring, is left to them.
 */
export function forestCover(
    looks: ForestCoverLooks, generator: WorldGenerator, ready?: (centerX: number, centerY: number) => boolean,
): HorizonCover {
    const source = forestSourceOf(generator)
    const trees = looks.impostors.slice(0, 2 * TREE_VARIANTS)
    const top = trees.reduce((sum, bounds) => sum + bounds.bottom + bounds.height, 0) / trees.length
    const placed = LEFT_REACH
    return {
        material: looks.cover,
        lift: top * (TREE.minScale + TREE.maxScale) / 2,
        minDensity: MIN_COVER_DENSITY,
        densityAt(x, y, step){
            const level = levelForStep(step)
            const size = LEVELS[level]!.size
            const trees = source.treesOf(level, Math.floor(x / size), Math.floor(y / size))
            return Math.min(1, trees / (size * size) * TREE_GROUND)
        },
        ...ready ? { ready } : {},
        leftAt(middleX, middleY, centerX, centerY){
            return Math.abs(middleX - centerX) < placed && Math.abs(middleY - centerY) < placed
        },
    }
}
