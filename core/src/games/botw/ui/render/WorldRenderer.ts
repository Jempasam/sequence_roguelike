import { MeshBuilder } from "../../../../engine/gpu"
import type { Camera, Gpu, Material, Model, Painter } from "../../../../engine/gpu"
import { Aabb, Frustum, Mat4 } from "../../../../engine/math"
import { FOREST_RADIUS } from "../../sim/forest/Forest"
import { selectLod } from "../../sim/lod/LodPolicy"
import type { LodConfig } from "../../sim/lod/LodPolicy"
import { CHUNK_SIZE } from "../../sim/world/ChunkTerrain"
import { ChunkStreamer, DEFAULT_STREAM } from "../../sim/world/ChunkStreamer"
import type { LoadedChunk, StreamConfig, StreamListener } from "../../sim/world/ChunkStreamer"
import type { WorldDelta } from "../../sim/world/WorldDelta"
import type { WorldGenerator } from "../../sim/world/WorldGenerator"
import type { ImpostorBounds } from "../models/impostors"
import { Crossfade } from "./Crossfade"
import { addDetailBillboards, addDetails } from "./detailMeshes"
import { addHouseLook, addWallLook } from "./townLooks"
import { lookOf, OBJECT_LEVELS, OBJECT_LOD } from "./objectLods"
import type { LookTargets } from "./objectLods"
import { addTerrainMesh, addWaterMesh } from "./TerrainMesh"

/** The samples between two vertices of the ground at each level of detail: a metre, then 2, 4 and 8. */
export const TERRAIN_STRIDES: readonly number[] = [1, 2, 4, 8]

/** The distances of the levels of the ground, from the player to the center of a chunk. */
export const TERRAIN_LOD: LodConfig = { distances: [90, 170, 280], hysteresis: 12 }

/**
 * The distances of the small things on the ground: their meshes in the nearest chunks, then billboards of
 * their impostors, none beyond.
 */
export const DETAIL_LOD: LodConfig = { distances: [80, 160], hysteresis: 10 }

/** The height of the tallest object above the ground, in metres: what a chunk's bounds are raised by. */
const TALLEST = 25

/** How many models the renderer builds in one update, besides the ground of a chunk just loaded. */
const BUILDS_PER_UPDATE = 2

/** The models of one level of a part of a chunk. */
interface Level {
    readonly level: number
    readonly models: Model[]
    readonly triangles: number
}

/** What is drawn of a chunk. */
interface Drawn {
    ground: Level

    /** The level of the objects; their models are the ones of `fade`, which fades a level into the next. */
    objects: Level | null
    readonly fade: Crossfade

    /** The small things on the ground: meshes, billboards, or level 2 with no model. */
    details: Level | null

    /** How far the center of the chunk was from the player at the last update, in metres. */
    distance: number
}

/** A chunk whose levels are to change, and the levels it should be at. */
interface Wanted {
    drawn: Drawn
    chunk: LoadedChunk
    ground: number
    objects: number
    details: number
}

/** What the renderer draws with. */
export interface WorldRendererMaterials {
    readonly ground: Material
    readonly things: Material
    readonly billboards: Material

    /** Where each shape stands in its impostor. */
    readonly impostors: readonly ImpostorBounds[]
}

/** A figure of what the renderer draws. */
export interface WorldStats {
    /** The chunks drawn. */
    chunks: number

    /** How many of them the camera saw in the last draw. */
    visible: number

    /** The triangles of the ground and of the objects. */
    triangles: number

    /** How many chunks are drawn at each level of the ground. */
    groundLevels: number[]

    /** How many chunks are drawn at each level of the objects. */
    objectLevels: number[]
}

/**
 * Draws the world the streamer holds: the ground of each loaded chunk, and the objects of the nearer ones,
 * each chunk's objects merged into a few models, since WebGL 1 has no instancing.
 *
 * @remarks
 * It listens to the streamer, so the models of a chunk are built when it is loaded and freed when it goes.
 * Each chunk is drawn at a level of detail chosen by its distance from the player, with some hysteresis. A
 * new level is built before the old one is freed, a few per update, so a change shows no hole and no frame
 * is spent on many of them at once. Skirts under the edges of the ground close the cracks between levels.
 */
export class WorldRenderer implements StreamListener {

    /** The chunks held, which are the ones to walk on. */
    public readonly streamer: ChunkStreamer

    /** What the player changed in the objects. */
    public readonly delta: WorldDelta

    constructor(
        gpu: Gpu, materials: WorldRendererMaterials, generator: WorldGenerator,
        delta: WorldDelta, config: StreamConfig = DEFAULT_STREAM,
    ) {
        this.#gpu = gpu
        this.#ground = materials.ground
        this.#things = materials.things
        this.#billboardMaterial = materials.billboards
        this.#looks = { meshes: this.#builder, billboards: this.#billboards, impostors: materials.impostors }
        this.delta = delta
        this.#generator = generator
        this.streamer = new ChunkStreamer(generator, config, this)
    }


    /**
     * Draw the objects of a chunk again, after one of them changed. Without a chunk, all of them.
     */
    public refreshObjects(chunk?: LoadedChunk): void {
        for(const [held, drawn] of this.#drawn){
            if(chunk && held !== chunk) continue
            if(drawn.objects) drawn.fade.replace(this.#buildObjects(held, drawn.objects.level).models, false)
        }
    }


    /** Are the objects of a chunk drawn whole, built and done fading in? */
    public objectsShown(cx: number, cy: number): boolean {
        const chunk = this.streamer.at(cx, cy)
        const drawn = chunk ? this.#drawn.get(chunk) : undefined
        return drawn !== undefined && drawn.objects !== null && !drawn.fade.fading
    }

    /** How many chunks are drawn. */
    public get chunkCount(): number { return this.#drawn.size }

    /** The figures of what is drawn now. */
    public stats(): WorldStats {
        const stats: WorldStats = {
            chunks: this.#drawn.size, visible: this.#visible, triangles: 0,
            groundLevels: TERRAIN_STRIDES.map(() => 0),
            objectLevels: Array.from({ length: OBJECT_LEVELS }, () => 0),
        }
        for(const drawn of this.#drawn.values()){
            stats.triangles += drawn.ground.triangles + (drawn.objects?.triangles ?? 0)
                + (drawn.details?.triangles ?? 0)
            stats.groundLevels[drawn.ground.level]++
            stats.objectLevels[drawn.objects?.level ?? OBJECT_LEVELS - 1]++
        }
        return stats
    }

    /**
     * Follow the player: load and free chunks, and move the levels of detail.
     *
     * @param loads - How many chunks to load at most; the budget of the streamer by default.
     */
    public update(x: number, y: number, loads?: number): void {
        this.#x = x
        this.#y = y
        this.streamer.update(x, y, loads)
        const wanted: Wanted[] = []
        for(const [chunk, drawn] of this.#drawn){
            drawn.distance = this.#distanceTo(chunk)
            const ground = selectLod(drawn.distance, drawn.ground.level, TERRAIN_LOD)
            const objects = selectLod(drawn.distance, drawn.objects?.level ?? null, OBJECT_LOD)
            const details = selectLod(drawn.distance, drawn.details?.level ?? null, DETAIL_LOD)
            if(
                ground !== drawn.ground.level || objects !== (drawn.objects?.level ?? -1)
                || details !== (drawn.details?.level ?? -1)
            ){
                wanted.push({ drawn, chunk, ground, objects, details })
            }
        }
        wanted.sort((a, b) => a.drawn.distance - b.drawn.distance)
        let builds = BUILDS_PER_UPDATE
        for(const { drawn, chunk, ground, objects, details } of wanted){
            if(builds <= 0) break
            if(details !== (drawn.details?.level ?? -1)){
                this.#free(drawn.details)
                drawn.details = this.#buildDetails(chunk, details)
                builds--
            }
            if(builds <= 0) break
            if(objects !== (drawn.objects?.level ?? -1)){
                drawn.objects = this.#buildObjects(chunk, objects)
                drawn.fade.replace(drawn.objects.models)
                builds--
            }
            if(ground !== drawn.ground.level && builds > 0){
                const old = drawn.ground
                drawn.ground = this.#buildGround(chunk, ground)
                this.#free(old)
                builds--
            }
        }
    }

    /**
     * Draw the ground and the objects of the chunks the camera sees: a chunk outside its frustum costs no
     * draw call.
     *
     * @param now - The time, in seconds, which the fades between levels follow.
     */
    public draw(painter: Painter, camera: Camera, now: number): void {
        this.#frustum.setFromMatrix(camera.viewProjectionInto(this.#matrix))
        this.#visible = 0
        for(const [chunk, drawn] of this.#drawn){
            const { terrain } = chunk
            const { originX, originY } = terrain
            const low = terrain.minHeight - FOREST_RADIUS
            this.#bounds.min.set(originX - FOREST_RADIUS, originY - FOREST_RADIUS, low)
            const spill = CHUNK_SIZE + FOREST_RADIUS
            const high = terrain.maxHeight + FOREST_RADIUS + TALLEST
            this.#bounds.max.set(originX + spill, originY + spill, high)
            if(this.#frustum.classifyAabb(this.#bounds) === "outside") continue
            this.#visible++
            for(const model of drawn.ground.models) painter.model(model)
            drawn.fade.draw(painter, now)
            if(drawn.details) for(const model of drawn.details.models) painter.model(model)
        }
    }

    /** Free the geometry. */
    public dispose(): void {
        for(const drawn of this.#drawn.values()){
            this.#free(drawn.ground)
            drawn.fade.dispose()
            this.#free(drawn.details)
        }
        this.#drawn.clear()
    }

    chunkLoaded(chunk: LoadedChunk): void {
        const distance = this.#distanceTo(chunk)
        const ground = this.#buildGround(chunk, selectLod(distance, null, TERRAIN_LOD))
        this.#drawn.set(chunk, { ground, objects: null, fade: new Crossfade(), details: null, distance })
    }

    chunkUnloaded(chunk: LoadedChunk): void {
        const drawn = this.#drawn.get(chunk)
        if(!drawn) return
        this.#free(drawn.ground)
        drawn.fade.dispose()
        this.#free(drawn.details)
        this.#drawn.delete(chunk)
    }


    readonly #gpu: Gpu
    readonly #ground: Material
    readonly #things: Material
    readonly #billboardMaterial: Material
    readonly #builder = new MeshBuilder()
    readonly #billboards = new MeshBuilder()
    readonly #looks: LookTargets
    readonly #drawn = new Map<LoadedChunk, Drawn>()
    readonly #frustum = new Frustum()
    readonly #matrix = new Mat4()
    readonly #bounds = new Aabb()
    readonly #generator: WorldGenerator
    #visible = 0
    #x = 0
    #y = 0

    #distanceTo(chunk: LoadedChunk): number {
        const { cx, cy } = chunk.terrain
        return Math.hypot((cx + 0.5) * CHUNK_SIZE - this.#x, (cy + 0.5) * CHUNK_SIZE - this.#y)
    }

    #buildGround(chunk: LoadedChunk, level: number): Level {
        this.#builder.clear()
        this.#builder.transform.identity()
        addTerrainMesh(this.#builder, chunk.terrain, TERRAIN_STRIDES[level], true)
        addWaterMesh(this.#builder, chunk.terrain)
        return this.#upload(level, this.#ground)
    }

    /** The objects of a chunk at a level, each as the chain of its kind draws it there. */
    #buildObjects(chunk: LoadedChunk, level: number): Level {
        this.#builder.clear()
        this.#billboards.clear()
        for(const object of chunk.objects){
            lookOf(object, level)?.add(this.#looks, object, this.delta.get(object.id))
        }
        for(const house of chunk.houses) addHouseLook(this.#looks, house, level)
        for(const wall of chunk.walls) addWallLook(this.#looks, wall, level)
        this.#builder.transform.identity()
        const meshes = this.#upload(level, this.#things)
        const billboards = this.#billboards.build(this.#gpu, this.#billboardMaterial)
        return {
            level,
            models: [...meshes.models, ...billboards],
            triangles: meshes.triangles + this.#billboards.triangleCount,
        }
    }

    /** The small things of a chunk at a level: as meshes, as billboards of their impostors, or none. */
    #buildDetails(chunk: LoadedChunk, level: number): Level {
        const generator = this.#generator
        const blocked = (x: number, y: number): boolean => generator.inStructure(x, y)
        if(level === 1){
            this.#billboards.clear()
            const { impostors } = this.#looks
            addDetailBillboards(this.#billboards, chunk.terrain, generator.seed, impostors, blocked)
            const models = this.#billboards.build(this.#gpu, this.#billboardMaterial)
            return { level, models, triangles: this.#billboards.triangleCount }
        }
        this.#builder.clear()
        if(level === 0) addDetails(this.#builder, chunk.terrain, generator.seed, blocked)
        return this.#upload(level, this.#things)
    }

    /** Make the models of what the builder holds. */
    #upload(level: number, material: Material): Level {
        const models = this.#builder.build(this.#gpu, material)
        return { level, models, triangles: this.#builder.triangleCount }
    }

    #free(level: Level | null): void {
        if(level) for(const model of level.models) model.dispose()
    }
}
