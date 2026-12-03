import { MeshBuilder } from "../../../../engine/gpu"
import type { Camera, Gpu, Material, Painter } from "../../../../engine/gpu"
import { Aabb, Frustum, Mat4, hashCell } from "../../../../engine/math"
import { FOREST_RADIUS, forestOf } from "../../sim/forest/Forest"
import type { Forest } from "../../sim/forest/Forest"
import { forestSourceOf } from "../../sim/forest/ForestSource"
import type { ObjectInstance } from "../../sim/objects/ObjectKind"
import { TREE } from "../../sim/objects/ObjectKinds"
import { spawnObjects } from "../../sim/objects/ObjectSpawner"
import { CHUNK_SIZE, chunkOf } from "../../sim/world/ChunkTerrain"
import type { ChunkStreamer } from "../../sim/world/ChunkStreamer"
import { LazyChunkGround } from "../../sim/world/LazyChunkGround"
import type { WorldGenerator } from "../../sim/world/WorldGenerator"
import { WorldGround } from "../../sim/world/WorldGround"
import type { Point } from "../../sim/town/Town"
import { toSegment } from "../../sim/town/Town"
import type { ImpostorBounds } from "../models/impostors"
import { TREE_VARIANTS } from "../models/trees"
import { Crossfade } from "./Crossfade"
import { addRoundRoof } from "./groundCover"
import type { CoverGround } from "./groundCover"
import { farLookOf } from "./objectLods"
import { addHouseBillboard, addVillagerBillboard, addWallCard } from "./townLooks"
import type { LookTargets } from "./objectLods"

/** How far the objects are placed beyond the chunks held, in rings of chunks around the player's chunk. */
export const FAR_RINGS = 20

/** The ring from which a forest is drawn as its roof instead of its trees, and how far it lags going back. */
export const ROOF_RING = 7

/**
 * How far from the center of a ring of the horizon its cover leaves the cells to the far chunks, in metres,
 * and the widest of those cells over half.
 */
export const LEFT_REACH = (FAR_RINGS + 1) * CHUNK_SIZE
const LEFT_MARGIN = 64
const ROOF_LAG = 1

/** The rings from which the roofs are coarser, one step each. */
const COARSE_RINGS: readonly number[] = [12]

/** The side of the cells of a roof, in metres, at each step of {@link levelAt}. */
const ROOF_STEPS: readonly number[] = [8, 16]

/** How much ground one tree covers in a forest full enough for its roof to be dense, in square metres. */
export const TREE_GROUND = 64

/**
 * The least density a forest is drawn as a roof from, as L1: sparser, it shows a few trees of its own at
 * every ring, a tree alone being a forest of one tree.
 */
export const MIN_ROOF_DENSITY = 0.5

/** How dense the roof of a forest is, from its trees and its disk: its trees over those of a full forest. */
export function roofDensity(trees: number, radius: number): number {
    return Math.min(1, trees * TREE_GROUND / (Math.PI * radius * radius))
}

/** How a far chunk draws its forest at a ring: -1 as its trees, else the step of its roof. */
export function levelAt(ring: number): number {
    if(ring < ROOF_RING) return -1
    return COARSE_RINGS.filter(from => ring >= from).length
}

/** How much higher than another a roof may stand, in metres, so two roofs overlapping do not fight. */
const ROOF_SHIFT = 0.6

/**
 * How much building one update does at most: a roof costs one, made from its forest alone; planting the trees
 * of a chunk costs {@link PLANT_COST}.
 */
const BUILDS_PER_UPDATE = 24
const PLANT_COST = 4

/** How far above its highest ground a far chunk's things reach, in metres: what its bounds are raised by. */
const TALLEST = 25

/** What the far objects are drawn with. */
export interface FarObjectMaterials {
    readonly billboards: Material
    readonly cover: Material
    readonly impostors: readonly ImpostorBounds[]
}

/** A far chunk: its forest, its trees once planted, and what is drawn of them. */
interface FarChunk {
    readonly cx: number
    readonly cy: number

    /**
     * The ground the roof of its forest lies on, spilling over its neighbours: the generator's, so the roof
     * builds no ground of its neighbours.
     */
    readonly ground: CoverGround

    /** Its trees, once planted: only when drawn, a roof needing none. */
    trees: readonly ObjectInstance[] | null

    /** How many trees its forest declares. */
    readonly declared: number
    readonly forest: Forest
    readonly low: number
    readonly high: number
    /** The level of its groups, -1 for none. */
    level: number

    /** What is drawn, which fades in, and from trees alone to covers and back. */
    readonly fade: Crossfade
    triangles: number
}

/**
 * Draws the objects beyond the chunks the streamer holds, out to {@link FAR_RINGS} rings of chunks, as the
 * simulation has them, a higher level the farther: L0, the trees as billboards; from {@link ROOF_RING} on,
 * L1, each forest as its own round roof over its disk, as dense as its trees fill it, or as a few trees of
 * its own when too sparse for one ({@link MIN_ROOF_DENSITY}), out to the last ring; from
 * {@link COARSE_RINGS} on, the roofs are coarser.
 *
 * @remarks
 * A roof is made from the forest of L1 alone, its disk and the trees it declares, without planting them. The
 * trees are planted only when drawn, from the generator without building the ground, so they are the very
 * ones placed once the chunk is held. A far chunk is built a few at a time, nearest first, and freed past the
 * last ring. The last ring of the chunks held is built too, ready for when one is let go. A far chunk is not
 * drawn while the near renderer shows the objects of its chunk whole, so the two overlap while those fade in,
 * and it shows whole again once they go. Drawn in the far pass.
 */
export class FarObjectRenderer {

    /**
     * @param shownNear - Does the near renderer show the objects of a chunk, whole? Until then, the far one
     * draws them too, so the hand over shows no hole.
     * @param shownByTown - Is an impostor of its town drawn over the buildings of a chunk? Until then, a far
     * chunk going to its roof keeps drawing its houses.
     */
    constructor(
        gpu: Gpu, materials: FarObjectMaterials, generator: WorldGenerator, streamer: ChunkStreamer,
        shownNear: (cx: number, cy: number) => boolean,
        shownByTown: (cx: number, cy: number) => boolean = () => true,
    ){
        this.#gpu = gpu
        this.#materials = materials
        this.#generator = generator
        this.#streamer = streamer
        this.#shownNear = shownNear
        this.#shownByTown = shownByTown
        this.#looks = { meshes: this.#unused, billboards: this.#billboards, impostors: materials.impostors }
        const trees = materials.impostors.slice(0, 2 * TREE_VARIANTS)
        const top = trees.reduce((sum, bounds) => sum + bounds.bottom + bounds.height, 0) / trees.length
        this.#treeTop = top * (TREE.minScale + TREE.maxScale) / 2
    }


    /** How many far chunks are built, and their triangles. */
    public get chunkCount(): number { return this.#chunks.size }

    /**
     * The level a far chunk is drawn at, -1 for its trees and houses, or `null` where it draws nothing: not
     * built, empty, or left to the near renderer.
     */
    public levelShown(cx: number, cy: number): number | null {
        const chunk = this.#chunks.get(keyOf(cx, cy))
        if(!chunk) return null

        if(chunk.fade.models.length === 0 || this.#shownNear(cx, cy)) return null
        return chunk.level
    }

    public get triangles(): number {
        let triangles = 0
        for(const chunk of this.#chunks.values()) triangles += chunk.triangles
        return triangles
    }

    /** Is it the time of the day the people of the towns are out? The chunks of towns are built again. */
    public set peopleOut(out: boolean) {
        if(out === this.#peopleOut) return
        this.#peopleOut = out
        for(const chunk of this.#chunks.values()){
            if(chunk.level < 0 && this.#generator.towns.buildingsOf(chunk.cx, chunk.cy).houses.length > 0){
                chunk.level = NaN
            }
        }
    }

    /** Follow the player: free the chunks gone past the last ring, build the missing ones, nearest first. */
    public update(x: number, y: number, left: readonly { x: number, y: number }[] = []): void {
        const { cx, cy } = chunkOf(x, y)
        const inner = this.#streamer.config.loadRadius
        const squares = left.map(center => leftSquare(center.x, center.y))
        for(const [key, chunk] of this.#chunks){
            if(ring(chunk.cx - cx, chunk.cy - cy) <= FAR_RINGS + 1) continue
            if(squares.some(square => within(square, chunk.cx, chunk.cy))) continue
            chunk.fade.dispose()
            this.#chunks.delete(key)
        }
        let builds = BUILDS_PER_UPDATE
        // THE LEVELS OF THE GROUPS TO CHANGE, WITH A LAG SO A CHUNK ON A LIMIT DOES NOT FLICKER //
        for(const chunk of this.#chunks.values()){
            if(builds <= 0) break
            const distance = ring(chunk.cx - cx, chunk.cy - cy)
            const wanted = levelAt(distance)
            if(chunk.level === wanted || chunk.level === levelAt(distance + ROOF_LAG)) continue
            const keeps = chunk.level < 0 && wanted >= 0 && this.#holdsBuildings(chunk)
            if(keeps && !this.#shownByTown(chunk.cx, chunk.cy)) continue
            builds -= this.#costOf(chunk, wanted)
            this.#build(chunk, wanted, true)
        }
        // THE MISSING CHUNKS, NEAREST FIRST //
        for(let r = inner; r <= FAR_RINGS && builds > 0; r++){
            for(let dy = -r; dy <= r && builds > 0; dy++){
                for(let dx = -r; dx <= r && builds > 0; dx++){
                    if(ring(dx, dy) !== r || this.#chunks.has(keyOf(cx + dx, cy + dy))) continue
                    const chunk = this.#place(cx + dx, cy + dy)
                    builds -= this.#costOf(chunk, levelAt(r))
                    this.#build(chunk, levelAt(r), !this.#shownNear(chunk.cx, chunk.cy))
                    this.#chunks.set(keyOf(chunk.cx, chunk.cy), chunk)
                }
            }
        }
        // THE CHUNKS THE HORIZON LEAVES, BEYOND THE RINGS //
        for(const square of squares){
            for(let j = square.cy0; j <= square.cy1 && builds > 0; j++){
                for(let i = square.cx0; i <= square.cx1 && builds > 0; i++){
                    const r = ring(i - cx, j - cy)
                    if(r <= FAR_RINGS || this.#chunks.has(keyOf(i, j))) continue
                    const chunk = this.#place(i, j)
                    builds -= this.#costOf(chunk, levelAt(r))
                    this.#build(chunk, levelAt(r), false)
                    this.#chunks.set(keyOf(i, j), chunk)
                }
            }
        }
    }

    /**
     * Is every chunk the horizon leaves around a center of a ring drawn, by this renderer or the near one?
     * Those within the chunks the streamer holds are the near renderer's.
     */
    public ready(centerX: number, centerY: number, x: number, y: number): boolean {
        const { cx, cy } = chunkOf(x, y)
        const inner = this.#streamer.config.loadRadius
        const square = leftSquare(centerX, centerY)
        for(let j = square.cy0; j <= square.cy1; j++){
            for(let i = square.cx0; i <= square.cx1; i++){
                if(ring(i - cx, j - cy) < inner || this.#chunks.has(keyOf(i, j))) continue
                return false
            }
        }
        return true
    }

    /**
     * Draw the far chunks the camera sees and the streamer does not hold.
     *
     * @param now - The time, in seconds, which the fades follow.
     */
    public draw(painter: Painter, camera: Camera, now: number): void {
        this.#frustum.setFromMatrix(camera.viewProjectionInto(this.#matrix))
        for(const chunk of this.#chunks.values()){
            if(chunk.fade.models.length === 0 && !chunk.fade.fading) continue
            const originX = chunk.cx * CHUNK_SIZE
            const originY = chunk.cy * CHUNK_SIZE
            this.#bounds.min.set(originX - FOREST_RADIUS, originY - FOREST_RADIUS, chunk.low - 1)
            const spill = CHUNK_SIZE + FOREST_RADIUS
            this.#bounds.max.set(originX + spill, originY + spill, chunk.high + TALLEST)
            if(this.#frustum.classifyAabb(this.#bounds) === "outside") continue
            chunk.fade.draw(painter, now, this.#shownNear(chunk.cx, chunk.cy))
        }
    }

    /** Free the geometry. */
    public dispose(): void {
        for(const chunk of this.#chunks.values()) chunk.fade.dispose()
        this.#chunks.clear()
    }


    readonly #gpu: Gpu
    readonly #materials: FarObjectMaterials
    readonly #generator: WorldGenerator
    readonly #streamer: ChunkStreamer
    readonly #shownNear: (cx: number, cy: number) => boolean
    readonly #shownByTown: (cx: number, cy: number) => boolean
    readonly #chunks = new Map<number, FarChunk>()
    #peopleOut = true
    readonly #billboards = new MeshBuilder()
    readonly #covers = new MeshBuilder()
    readonly #unused = new MeshBuilder()
    readonly #looks: LookTargets

    /** How high the crowns of a tree of a mean size reach, which a roof stands at. */
    readonly #treeTop: number
    readonly #frustum = new Frustum()
    readonly #matrix = new Mat4()
    readonly #bounds = new Aabb()

    /**
     * Make a far chunk from its forest alone, as L1 has it: its disk and the trees it declares. Its trees are
     * planted only once it draws them.
     */
    #place(cx: number, cy: number): FarChunk {
        const generator = this.#generator
        const forest = forestOf(generator.seed, cx, cy)
        const heights = [generator.height(forest.x, forest.y)]
        for(const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const){
            heights.push(generator.height((cx + i) * CHUNK_SIZE, (cy + j) * CHUNK_SIZE))
        }
        return {
            cx,
            cy,
            ground: { heightAt: (x: number, y: number): number => generator.height(x, y) },
            trees: null,
            declared: forestSourceOf(generator).treesOf(1, cx, cy),
            forest,
            low: Math.min(...heights) - FOREST_RADIUS,
            high: Math.max(...heights) + FOREST_RADIUS,
            level: -1,
            fade: new Crossfade(),
            triangles: 0,
        }
    }

    /** The trees of a far chunk, planted the first time they are asked: the only objects seen so far. */
    #treesOf(chunk: FarChunk): readonly ObjectInstance[] {
        if(!chunk.trees){
            const generator = this.#generator
            const ground = new LazyChunkGround(generator, chunk.cx, chunk.cy)
            const blocked = (x: number, y: number): boolean => generator.inStructure(x, y)
            const around = new WorldGround(generator, ground)
            chunk.trees = spawnObjects(generator.seed, ground, around, [TREE], blocked, chunk.declared)
        }
        return chunk.trees
    }

    /** Does a far chunk hold houses or pieces of a rampart? */
    #holdsBuildings(chunk: FarChunk): boolean {
        const { houses, walls } = this.#generator.towns.buildingsOf(chunk.cx, chunk.cy)
        return houses.length + walls.length > 0
    }

    /** What building a far chunk at a level costs of the budget of an update. */
    #costOf(chunk: FarChunk, level: number): number {
        return this.#drawsTrees(chunk, level) && !chunk.trees ? PLANT_COST : 1
    }

    /** Would a far chunk draw its trees at a level, which costs planting them? Only below the roofs. */
    #drawsTrees(_chunk: FarChunk, level: number): boolean {
        return level < 0
    }

    /** Does a forest show at a level as a few trees of its own, being too sparse for a roof there? */
    #sketched(chunk: FarChunk, level: number): boolean {
        return level >= 0 && roofDensity(chunk.declared, chunk.forest.radius) < MIN_ROOF_DENSITY
    }

    /**
     * The trees a sparse forest shows from afar, as L1 has it: as many as it declares, spread over its disk
     * by its own hash, without planting them. They are not its very trees, which the fade at
     * {@link ROOF_RING} hands over to.
     */
    #sketchOf(chunk: FarChunk): ObjectInstance[] {
        const { x, y, radius } = chunk.forest
        const trees: ObjectInstance[] = []
        for(let k = 0; k < chunk.declared; k++){
            const angle = hashCell(chunk.cx, chunk.cy, k, 41) * 2 * Math.PI
            const distance = Math.sqrt(hashCell(chunk.cx, chunk.cy, k, 42)) * radius
            const px = x + Math.cos(angle) * distance
            const py = y + Math.sin(angle) * distance
            trees.push({
                id: "",
                kind: TREE,
                x: px,
                y: py,
                z: this.#generator.height(px, py),
                scale: TREE.minScale + hashCell(chunk.cx, chunk.cy, k, 43) * (TREE.maxScale - TREE.minScale),
                yaw: hashCell(chunk.cx, chunk.cy, k, 44) * 2 * Math.PI,
                variant: hashCell(chunk.cx, chunk.cy, k, 45),
            })
        }
        return trees
    }

    /**
     * Build what a far chunk draws: its forest as its trees, or as its round roof at a step, made from the
     * forest alone without planting it.
     *
     * @param level - The step of the roof, -1 for the trees.
     * @param fade - Fade it in; without, it shows at once, as when it takes over from the near renderer.
     */
    /**
     * Add the town of a chunk as L1 has it: its houses as billboards, its rampart as cards, and, by day, its
     * people as many as the houses hold, standing in the street near their door, placed by hash: one does not
     * tell them from people walking, so far.
     */
    #addTown(chunk: FarChunk): void {
        const towns = this.#generator.towns
        const { houses, walls } = towns.buildingsOf(chunk.cx, chunk.cy)
        if(houses.length === 0 && walls.length === 0) return
        const impostors = this.#materials.impostors
        for(const house of houses) addHouseBillboard(this.#billboards, house, impostors)
        for(const wall of walls) addWallCard(this.#billboards, wall, impostors)
        const town = towns.townNear((chunk.cx + 0.5) * CHUNK_SIZE, (chunk.cy + 0.5) * CHUNK_SIZE)
        if(!this.#peopleOut || !town) return
        for(const house of houses){
            for(let k = 0; k < towns.peopleOf(house); k++){
                const roll = (n: number): number => {
                    return hashCell(Math.round(house.x), Math.round(house.y), k, 50 + n)
                }
                const [a, b] = nearestStreet(town.streets, house)
                const length = Math.hypot(b.x - a.x, b.y - a.y)
                const along = projectOn(house, a, b) + (roll(0) - 0.5) * 16 / length
                const t = Math.max(0, Math.min(1, along))
                const side = (roll(1) - 0.5) * 3 / length
                const x = a.x + (b.x - a.x) * t - (b.y - a.y) * side
                const y = a.y + (b.y - a.y) * t + (b.x - a.x) * side
                addVillagerBillboard(this.#billboards, x, y, town.z, roll(2) * 2 * Math.PI, impostors)
            }
        }
    }

    #build(chunk: FarChunk, level: number, fade: boolean): void {
        this.#billboards.clear()
        this.#covers.clear()
        if(this.#drawsTrees(chunk, level)){
            for(const tree of this.#treesOf(chunk)) farLookOf(tree)?.add(this.#looks, tree)
        } else if(this.#sketched(chunk, level)){
            for(const tree of this.#sketchOf(chunk)) farLookOf(tree)?.add(this.#looks, tree)
        } else if(chunk.declared > 0){
            const { x, y, radius } = chunk.forest
            const roof = {
                x,
                y,
                radius,
                lift: this.#treeTop + hashCell(chunk.cx, chunk.cy, 0, 31) * ROOF_SHIFT,
                density: roofDensity(chunk.declared, radius),
            }
            addRoundRoof(this.#covers, chunk.ground, roof, ROOF_STEPS[level]!)
        }
        if(level < 0) this.#addTown(chunk)
        chunk.level = level
        chunk.fade.replace([
            ...this.#billboards.build(this.#gpu, this.#materials.billboards),
            ...this.#covers.build(this.#gpu, this.#materials.cover),
        ], fade)
        chunk.triangles = this.#billboards.triangleCount + this.#covers.triangleCount
    }
}

/** The street of a town nearest a point. */
function nearestStreet(streets: readonly (readonly [Point, Point])[], at: Point): readonly [Point, Point] {
    return streets.reduce((best, street) => {
        return toSegment(at, street[0], street[1]) < toSegment(at, best[0], best[1]) ? street : best
    })
}

/** Where a point falls along a segment, 0 at its start and 1 at its end. */
function projectOn(at: Point, a: Point, b: Point): number {
    const dx = b.x - a.x
    const dy = b.y - a.y
    return ((at.x - a.x) * dx + (at.y - a.y) * dy) / (dx * dx + dy * dy)
}

/** The chunks of a square, from corner to corner, both included. */
interface Square {
    readonly cx0: number
    readonly cy0: number
    readonly cx1: number
    readonly cy1: number
}

/**
 * The chunks the horizon leaves to the far chunks around the center of a ring: those a cell whose middle is
 * within {@link LEFT_REACH} of it may overlap, its cells being up to {@link LEFT_MARGIN} wide.
 */
function leftSquare(centerX: number, centerY: number): Square {
    const reach = LEFT_REACH + LEFT_MARGIN
    return {
        cx0: Math.floor((centerX - reach) / CHUNK_SIZE),
        cy0: Math.floor((centerY - reach) / CHUNK_SIZE),
        cx1: Math.floor((centerX + reach) / CHUNK_SIZE),
        cy1: Math.floor((centerY + reach) / CHUNK_SIZE),
    }
}

function within(square: Square, cx: number, cy: number): boolean {
    return cx >= square.cx0 && cx <= square.cx1 && cy >= square.cy0 && cy <= square.cy1
}

function ring(dx: number, dy: number): number {
    return Math.max(Math.abs(dx), Math.abs(dy))
}

function keyOf(cx: number, cy: number): number {
    return (cx + 32768) * 65536 + (cy + 32768)
}
