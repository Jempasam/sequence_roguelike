import type { Level } from "../layers/Level"
import { LEVEL_RATIO, LEVELS } from "../layers/Level"
import type { ObjectRecord } from "../layers/LayerObject"
import type { MapSource } from "../layers/MapSource"
import { gridSamples } from "../layers/SurfaceEngine"
import type { SurfaceEngine } from "../layers/SurfaceEngine"
import { CHUNK_SIZE } from "../world/ChunkTerrain"
import type { Biome } from "../world/ChunkTerrain"
import type { WorldGenerator } from "../world/WorldGenerator"
import { WorldGround } from "../world/WorldGround"
import { estimateDensity, forestOf, fullForestCount, plantForest, surfaceChance } from "./Forest"

/** How many points along a side the share of a parametric cell is weighed at. */
const SHARE_SAMPLES = 2

/** How many splits are kept once made, the oldest let go first: those around the player, with a margin. */
const SPLIT_CACHE = 8192

/** The forest source of a generator, made once: its splits are cached, so all its readers share them. */
export function forestSourceOf(generator: WorldGenerator): ForestSource {
    let source = SOURCES.get(generator)
    if(!source){
        source = new ForestSource(generator)
        SOURCES.set(generator, source)
    }
    return source
}

const SOURCES = new WeakMap<WorldGenerator, ForestSource>()

/**
 * The forests of the world at every level, as they are made before the player changes them: generated from
 * the top down, each level from the seed, the surface and the generation of its ancestors only.
 *
 * @remarks
 * Each cell declares how many trees it holds, without planting them, and splits them between its 4×4 cells
 * below, in proportion to how much the surface of each likes trees. The highest cell below the world weighs
 * its own number from the surface; every other takes the share its parent gives it, so the levels agree by
 * construction down to the forests.
 * - L0: the trees, planted in the disk of their forest up to the number it declares, kept in its chunk. Fewer
 * may find room: the forest learns it when they roll up, as of trees cut.
 * - L1: the forest of a chunk and its number of trees, its share of its massif.
 * - L2: the massif of 4×4 forests, weighing each forest from the surface of its disk.
 * - Parametric levels: the trees of the cell, weighing each cell below from a grid of the surface.
 * - The world: nothing yet.
 */
export class ForestSource implements MapSource, SurfaceEngine {

    constructor(
        private readonly generator: WorldGenerator,
        private readonly levels: readonly Level[] = LEVELS,
    ){
        if(levels.length < 4) throw new Error("A forest needs its levels L0, L1, L2 and the world.")
    }


    public objectsOf(level: number | Level, x: number, y: number): readonly ObjectRecord[] {
        const at = typeof level === "number" ? this.levels[level] : level
        if(!at) throw new Error(`No level ${level}: the world has ${this.levels.length}.`)
        if(at.index === 0) return this.#trees(x, y)
        if(at.index === 1) return [this.#forest(x, y)]
        if(at.index === this.levels.length - 1) return []
        const kind = at.index === 2 ? "massif" : "woodland"
        return [{ id: `${kind}:${at.index}:${x}:${y}`, kind, fields: { trees: this.treesOf(at.index, x, y) } }]
    }

    /** How many trees a cell declares, for a level from L1 to the one below the world. */
    public treesOf(level: number, x: number, y: number): number {
        if(level === this.#top) return this.#split(level, x, y).reduce((sum, share) => sum + share, 0)
        const px = Math.floor(x / LEVEL_RATIO)
        const py = Math.floor(y / LEVEL_RATIO)
        const shares = this.#split(level + 1, px, py)
        const share = shares[(y - py * LEVEL_RATIO) * LEVEL_RATIO + (x - px * LEVEL_RATIO)]!
        return level === 1 ? Math.round(share) : share
    }


    /** The highest level below the world, which weighs its own number of trees. */
    get #top(): number { return this.levels.length - 2 }

    #trees(cx: number, cy: number): ObjectRecord[] {
        const generator = this.generator
        const forest = forestOf(generator.seed, cx, cy)
        const blocked = (x: number, y: number): boolean => generator.inStructure(x, y)
        const ground = new WorldGround(generator)
        const trees = plantForest(generator.seed, forest, ground, blocked, undefined, this.treesOf(1, cx, cy))
        return trees.map(tree => ({
            id: tree.id,
            kind: tree.kind.id,
            fields: {
                forest: forest.id,
                x: tree.x,
                y: tree.y,
                z: tree.z,
                scale: tree.scale,
                yaw: tree.yaw,
                variant: tree.variant,
            },
        }))
    }

    #forest(cx: number, cy: number): ObjectRecord {
        const forest = forestOf(this.generator.seed, cx, cy)
        return {
            id: forest.id,
            kind: "forest",
            fields: {
                x: forest.x,
                y: forest.y,
                radius: forest.radius,
                trees: this.treesOf(1, cx, cy),
            },
        }
    }

    /** The trees of a cell of L2 or above split between its 4×4 cells below, row by row from north-west. */
    #split(level: number, x: number, y: number): readonly number[] {
        const key = `${level}:${x}:${y}`
        let shares = this.#splits.get(key)
        if(!shares){
            const weights = this.#weights(level, x, y)
            const sum = weights.reduce((total, weight) => total + weight, 0)
            const total = level === this.#top ? sum : this.treesOf(level, x, y)
            shares = weights.map(weight => sum > 0 ? total * weight / sum : 0)
            if(this.#splits.size >= SPLIT_CACHE) this.#splits.delete(this.#splits.keys().next().value!)
            this.#splits.set(key, shares)
        }
        return shares
    }

    /** How many trees the surface of each of the 4×4 cells below a cell would grow. */
    #weights(level: number, x: number, y: number): number[] {
        const generator = this.generator
        const full = fullForestCount()
        const below = this.levels[level - 1]!
        const weights: number[] = []
        for(let j = 0; j < LEVEL_RATIO; j++){
            for(let i = 0; i < LEVEL_RATIO; i++){
                const bx = x * LEVEL_RATIO + i
                const by = y * LEVEL_RATIO + j
                if(level === 2){
                    const forest = forestOf(generator.seed, bx, by)
                    weights.push(estimateDensity(this.#unbuilt, forest.x, forest.y, forest.radius) * full)
                    continue
                }
                const samples = gridSamples(bx * below.size, by * below.size, below.size, SHARE_SAMPLES)
                const chance = samples.reduce((sum, at) => sum + surfaceChance(generator, at.x, at.y), 0)
                const town = level === 3 ? generator.towns.townOf(bx, by) : null
                const built = town ? Math.min(1, Math.PI * (town.radius + 4) ** 2 / below.size ** 2) : 0
                weights.push(chance / samples.length * full * (below.size / CHUNK_SIZE) ** 2 * (1 - built))
            }
        }
        return weights
    }


    readonly #splits = new Map<string, readonly number[]>()

    /** The surface, as water where a building or a town stands: no tree is declared on their ground. */
    readonly #unbuilt = {
        height: (x: number, y: number): number => this.generator.height(x, y),
        biome: (x: number, y: number, height?: number): Biome => {
            return this.generator.inStructure(x, y) ? "water" : this.generator.biome(x, y, height)
        },
    }
}
