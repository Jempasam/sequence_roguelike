import { hashCell } from "../../../../engine/math"
import type { Vec3 } from "../../../../engine/math"
import { forestSourceOf } from "../forest/ForestSource"
import type { ObjectInstance } from "../objects/ObjectKind"
import { spawnObjects } from "../objects/ObjectSpawner"
import { pushOutOfStructure } from "../structures/Structure"
import type { Part } from "../structures/Structure"
import { houseParts, pushOutOfParts, wallParts } from "../town/buildings"
import type { House, WallSegment } from "../town/Town"
import { VillagerObject } from "../town/TownObjects"
import { CHUNK_SIZE, chunkOf } from "./ChunkTerrain"
import type { ChunkTerrain } from "./ChunkTerrain"
import { SEA_LEVEL } from "./WorldGenerator"
import type { WorldGenerator } from "./WorldGenerator"
import { WorldGround } from "./WorldGround"

/** How far the streamer reaches around a point, in chunks: the rings are square. */
export interface StreamConfig {
    /** Chunks within it are loaded, and drawn. */
    readonly loadRadius: number

    /** Chunks beyond it are freed. It is beyond the load radius, so a border walked over twice is free. */
    readonly unloadRadius: number

    /** Chunks within it are active: their objects are solid and may be acted on. */
    readonly activeRadius: number

    /** How many chunks one update may load at most. */
    readonly loadsPerUpdate: number
}

/** The usual reach of the streamer. */
export const DEFAULT_STREAM: StreamConfig = {
    loadRadius: 4, unloadRadius: 5, activeRadius: 2, loadsPerUpdate: 1,
}

/** A chunk the streamer holds. */
export interface LoadedChunk {
    readonly terrain: ChunkTerrain
    readonly objects: readonly ObjectInstance[]

    /** The houses and pieces of rampart of a town whose middle is in it, of L1. */
    readonly houses: readonly House[]
    readonly walls: readonly WallSegment[]

    /** The people of its houses, of L0: they walk the town by day. */
    readonly villagers: readonly VillagerObject[]

    /** The pieces of its buildings that stop a body, each where its building stands. */
    readonly solids: readonly Solid[]

    /** Is it close enough to the player for its objects to be solid and live? */
    active: boolean

    /** How far it is from the player, in chunks, as of the last update. */
    ring: number
}

/** The pieces of a building, in its own space, and where it stands. */
export interface Solid {
    readonly parts: readonly Part[]
    readonly x: number
    readonly y: number
    readonly z: number
    readonly yaw: number
}

/** Who is told when the world changes around the player. */
export interface StreamListener {
    chunkLoaded(chunk: LoadedChunk): void
    chunkUnloaded(chunk: LoadedChunk): void
}

/**
 * Keeps the chunks around the player: loads the nearest missing ones a few an update, frees the ones left
 * far behind, and says which are close enough to be active.
 *
 * @remarks
 * The load radius and the larger unload radius leave a margin, so standing on the border of the loaded world
 * does not load and free the same chunk over and over. Nearer chunks load first. The streamer is also the
 * ground of the physics: it answers the height of the ground and pushes bodies out of the solid objects.
 */
export class ChunkStreamer {

    /** The chunks held, by their place. */
    public readonly chunks = new Map<number, LoadedChunk>()

    constructor(
        public readonly generator: WorldGenerator,
        public readonly config: StreamConfig = DEFAULT_STREAM,
        private readonly listener?: StreamListener,
    ) {
        if(config.unloadRadius <= config.loadRadius){
            throw new Error("The unload radius is beyond the load radius, or chunks would load and free in turn.")
        }
    }


    /** How many chunks are held. */
    public get count(): number { return this.chunks.size }

    /** The chunk held at a place, if any. */
    public at(cx: number, cy: number): LoadedChunk | undefined {
        return this.chunks.get(keyOf(cx, cy))
    }

    /**
     * Follow the player.
     *
     * @param loads - How many chunks to load at most, by default the number of the configuration.
     * @returns How many chunks were loaded.
     */
    public update(x: number, y: number, loads: number = this.config.loadsPerUpdate): number {
        const { cx, cy } = chunkOf(x, y)
        const { loadRadius, unloadRadius, activeRadius } = this.config
        for(const [key, chunk] of this.chunks){
            chunk.ring = ringOf(chunk.terrain.cx - cx, chunk.terrain.cy - cy)
            if(chunk.ring > unloadRadius){
                this.chunks.delete(key)
                this.listener?.chunkUnloaded(chunk)
            } else {
                chunk.active = chunk.ring <= activeRadius
            }
        }
        const missing: [number, number, number][] = []
        for(let j = cy - loadRadius; j <= cy + loadRadius; j++){
            for(let i = cx - loadRadius; i <= cx + loadRadius; i++){
                if(!this.chunks.has(keyOf(i, j))) missing.push([(i - cx) ** 2 + (j - cy) ** 2, i, j])
            }
        }
        missing.sort((a, b) => a[0] - b[0])
        const count = Math.min(loads, missing.length)
        for(let n = 0; n < count; n++){
            const [, i, j] = missing[n]
            const terrain = this.generator.chunk(i, j)
            const ring = ringOf(i - cx, j - cy)
            const generator = this.generator
            const blocked = (x: number, y: number): boolean => generator.inStructure(x, y)
            const around = new WorldGround(generator, terrain)
            const trees = forestSourceOf(generator).treesOf(1, i, j)
            const objects = spawnObjects(generator.seed, terrain, around, undefined, blocked, trees)
            const chunk: LoadedChunk = {
                terrain, objects, ring, active: ring <= activeRadius, ...this.#townOf(i, j),
            }
            this.chunks.set(keyOf(i, j), chunk)
            this.listener?.chunkLoaded(chunk)
        }
        return count
    }

    /** The height of the surface of all the water of the world. */
    public readonly waterLevel = SEA_LEVEL

    /** The height of the ground at a point: the loaded one where a chunk is held, else the generator's. */
    public heightAt(x: number, y: number): number {
        const { cx, cy } = chunkOf(x, y)
        const chunk = this.chunks.get(keyOf(cx, cy))
        return chunk ? chunk.terrain.heightAt(x, y) : this.generator.height(x, y)
    }

    /**
     * Push a body out of the solid objects around it, sideways.
     *
     * @param position - The feet of the body, moved if it was inside an object.
     * @param radius - The radius of the body.
     * @returns Was it moved?
     */
    public collide(position: Vec3, radius: number): boolean {
        const { cx, cy } = chunkOf(position.x, position.y)
        let moved = false
        for(let j = -1; j <= 1; j++){
            for(let i = -1; i <= 1; i++){
                const chunk = this.chunks.get(keyOf(cx + i, cy + j))
                if(chunk?.active && pushOut(chunk.objects, position, radius)) moved = true
            }
        }
        for(let j = -1; j <= 1; j++){
            for(let i = -1; i <= 1; i++){
                for(const solid of this.chunks.get(keyOf(cx + i, cy + j))?.solids ?? []){
                    const { parts, x, y, z, yaw } = solid
                    if(pushOutOfParts(parts, x, y, z, yaw, position, radius)) moved = true
                }
            }
        }
        const structure = this.generator.structureNear(position.x, position.y)
        if(structure && pushOutOfStructure(structure, position, radius)) moved = true
        return moved
    }

    /**
     * Let the people of the active chunks live a moment.
     *
     * @param hour - The hour of the day now, from 0 to 24.
     */
    public advance(dt: number, hour: number): void {
        this.#hour = hour
        for(const chunk of this.chunks.values()){
            if(!chunk.active) continue
            for(const villager of chunk.villagers) villager.tick(dt)
        }
    }


    /** The town of a chunk: its buildings of L1, the people of its houses, the pieces that stop a body. */
    #townOf(cx: number, cy: number): Pick<LoadedChunk, "houses" | "walls" | "villagers" | "solids"> {
        const towns = this.generator.towns
        const { houses, walls } = towns.buildingsOf(cx, cy)
        const size = CHUNK_SIZE
        const town = towns.townNear((cx + 0.5) * size, (cy + 0.5) * size)
        const villagers: VillagerObject[] = []
        if(town){
            for(const house of houses){
                for(let k = 0; k < towns.peopleOf(house); k++){
                    const late = hashCell(this.generator.seed + 87, Math.round(house.x), k, 0) * 2
                    villagers.push(new VillagerObject(`${house.id}:villager:${k}`, house, town, () => this.#hour, late))
                }
            }
        }
        const solids: Solid[] = [
            ...houses.map(house => ({
                parts: houseParts(house.width, house.depth, house.floors, house.variant, "inside"),
                x: house.x, y: house.y, z: house.z, yaw: house.yaw,
            })),
            ...walls.map(wall => ({
                parts: wallParts(Math.hypot(wall.x1 - wall.x0, wall.y1 - wall.y0), wall.height, wall.gate, "inside"),
                x: wall.x0, y: wall.y0, z: wall.z, yaw: Math.atan2(wall.y1 - wall.y0, wall.x1 - wall.x0),
            })),
        ]
        return { houses, walls, villagers, solids }
    }

    #hour = 12
}

/** Push a point out of the cylinders of the solid objects it is inside. */
function pushOut(objects: readonly ObjectInstance[], position: Vec3, radius: number): boolean {
    let moved = false
    for(const object of objects){
        const body = object.kind.radius * object.scale
        if(body === 0 || position.z >= object.z + object.kind.height * object.scale) continue
        const dx = position.x - object.x
        const dy = position.y - object.y
        const reach = body + radius
        const distance = Math.hypot(dx, dy)
        if(distance >= reach) continue
        if(distance === 0){
            position.x += reach
        } else {
            position.x = object.x + dx / distance * reach
            position.y = object.y + dy / distance * reach
        }
        moved = true
    }
    return moved
}

/** The distance in chunks: the larger of the two differences. */
function ringOf(dx: number, dy: number): number {
    return Math.max(Math.abs(dx), Math.abs(dy))
}

/** A number for a chunk, for a map: the coordinates stay far below 2^15 for any world a player walks. */
function keyOf(cx: number, cy: number): number {
    return (cx + 32768) * 65536 + (cy + 32768)
}
