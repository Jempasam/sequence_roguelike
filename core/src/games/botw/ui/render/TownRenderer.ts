import { MeshBuilder } from "../../../../engine/gpu"
import type { Gpu, Material, Painter, Texture } from "../../../../engine/gpu"
import { BILLBOARD_AXIS } from "../../../../engine/gpu"
import type { PixelData } from "../../../../engine/image"
import { CHUNK_SIZE, chunkOf } from "../../sim/world/ChunkTerrain"
import type { House, TownPlan, WallSegment } from "../../sim/town/Town"
import { TOWN_CELL } from "../../sim/town/Town"
import type { WorldGenerator } from "../../sim/world/WorldGenerator"
import { IMPOSTOR_VIEWS, ViewBake } from "../models/impostors"

import { Template } from "../models/Template"
import { addCard } from "./billboardMeshes"
import { Crossfade } from "./Crossfade"
import { ROOF_RING } from "./FarObjectRenderer"
import { STRUCTURE_REACH } from "./StructureRenderer"
import { slotCorner, TOWN_FRAME, TOWN_INSET, TOWN_SLOTS } from "./townAtlas"
import { addHouseLook, addWallLook } from "./townLooks"

/** Beyond it, a town is one impostor; within it, one a chunk, a piece of its own shape, in metres. */
export const WHOLE_TOWN_REACH = 1500

/** A town, or a piece of one, seen from afar, as the atlas holds it. */
interface Baked {
    readonly slot: number

    /** The chunks its buildings stand in, by `cx:cy`. */
    readonly chunks: ReadonlySet<string>

    /** Its card, which fades in once baked and out once let go. */
    readonly fade: Crossfade

    /** Is it let go, fading out? */
    leaving: boolean
}

/** A piece being baked, in the slot it will have. */
interface Job {
    readonly key: string
    readonly piece: Piece
    readonly slot: number
    readonly bake: ViewBake
}

/** What a town seen from afar is drawn with. */
export interface TownLooks {
    readonly billboards: Material
    readonly albedo: Texture
    readonly normal: Texture

    /** The colors of the atlas of materials, the impostors are baked from. */
    readonly atlas: PixelData
}

/**
 * Draws the towns from beyond the rings where their houses are drawn one by one, out to the reach of the
 * buildings: as impostors baked when they come near, from their buildings of L1 only, never L0.
 *
 * @remarks
 * A town has no fixed shape, so within {@link WHOLE_TOWN_REACH} each chunk of it is an impostor of its own,
 * the piece of the town in it: from {@link ROOF_RING} on, where the far chunks stop drawing its houses.
 * Farther, the whole town is one impostor.
 */
export class TownRenderer {

    /**
     * @param shownElse - Do the far or near chunks draw the buildings of a chunk? A piece of a town stays
     * until they do or another piece does.
     */
    constructor(
        gpu: Gpu, looks: TownLooks, generator: WorldGenerator, shownElse: (cx: number, cy: number) => boolean,
    ){
        this.#shownElse = shownElse
        this.#gpu = gpu
        this.#looks = looks
        this.#generator = generator
    }


    /** How many triangles are drawn. */
    public get triangles(): number { return 2 * this.#baked.size }

    /** Follow the player: bake the pieces come near, forget the ones gone, a few a call. */
    public update(x: number, y: number): void {
        this.#step()
        const { cx, cy } = chunkOf(x, y)
        if(cx === this.#cx && cy === this.#cy && !this.#pending){
            this.#letGo()
            return
        }
        this.#cx = cx
        this.#cy = cy
        const wanted = this.#wanted(x, y)
        this.#lastWanted = wanted
        this.#letGo()
        if(this.#job && !wanted.has(this.#job.key)){
            this.#free.push(this.#job.slot)
            this.#job = null
        }
        this.#pending = false
        for(const [key, piece] of wanted){
            if(this.#baked.has(key) || this.#job?.key === key) continue
            this.#pending = true
            if(!this.#job && this.#free.length > 0) this.#job = this.#start(key, piece)
            break
        }
    }

    /**
     * Let go the pieces no longer wanted whose buildings something else draws whole now: a wanted piece, or
     * the far or near chunks. Until then they stay; then they fade out, and their slot is freed once gone.
     */
    #letGo(): void {
        const wanted = this.#lastWanted
        for(const [key, baked] of this.#baked){
            if(baked.leaving){
                if(baked.fade.fading) continue
                baked.fade.dispose()
                this.#free.push(baked.slot)
                this.#baked.delete(key)
                continue
            }
            if(wanted.has(key)) continue
            if(![...baked.chunks].every(chunk => this.#takenOver(chunk))) continue
            baked.leaving = true
            baked.fade.replace([])
        }
    }

    /**
     * Is a chunk of a piece let go drawn by what follows it? The far or near chunks, else the wanted piece
     * over it once baked. With none wanted over it, beyond the rings the far chunks draw houses in, it is
     * out of reach and nothing follows.
     */
    #takenOver(chunk: string): boolean {
        const [cx, cy] = chunk.split(":").map(Number) as [number, number]
        if(this.#shownElse(cx, cy)) return true
        let followed = false
        for(const [key, piece] of this.#lastWanted){
            if(!piece.chunks.has(chunk)) continue
            if(this.#whole(this.#baked.get(key))) return true
            followed = true
        }
        return !followed && Math.max(Math.abs(cx - this.#cx), Math.abs(cy - this.#cy)) >= ROOF_RING
    }

    /** Is a piece drawn whole: baked, faded in, not let go? */
    #whole(baked: Baked | undefined): boolean {
        return baked !== undefined && !baked.leaving && !baked.fade.fading
    }

    /** Is an impostor drawn whole over the buildings of a chunk? */
    public shows(cx: number, cy: number): boolean {
        const key = `${cx}:${cy}`
        for(const baked of this.#baked.values()) if(this.#whole(baked) && baked.chunks.has(key)) return true
        return false
    }

    /**
     * @param now - The time, in seconds, which the fades follow.
     */
    public draw(painter: Painter, now: number): void {
        for(const baked of this.#baked.values()) baked.fade.draw(painter, now)
    }

    /** Free the geometry. */
    public dispose(): void {
        for(const baked of this.#baked.values()) baked.fade.dispose()
        this.#baked.clear()
    }


    /** The pieces to draw around a point, nearest first, by key. */
    #wanted(x: number, y: number): Map<string, Piece> {
        const { cx, cy } = chunkOf(x, y)
        const pieces: [number, string, Piece][] = []
        const reach = Math.ceil(STRUCTURE_REACH / TOWN_CELL)
        const gx = Math.floor(x / TOWN_CELL)
        const gy = Math.floor(y / TOWN_CELL)
        for(let j = gy - reach; j <= gy + reach; j++){
            for(let i = gx - reach; i <= gx + reach; i++){
                const town = this.#generator.towns.townOf(i, j)
                if(!town) continue
                const distance = Math.hypot(town.x - x, town.y - y)
                if(distance > STRUCTURE_REACH) continue
                if(distance > WHOLE_TOWN_REACH){
                    pieces.push([distance, town.id, wholeOf(town)])
                    continue
                }
                for(const piece of piecesOf(town)){
                    if(Math.max(Math.abs(piece.cx - cx), Math.abs(piece.cy - cy)) < ROOF_RING) continue
                    pieces.push([Math.hypot(piece.x - x, piece.y - y), `${town.id}:${piece.cx}:${piece.cy}`, piece])
                }
            }
        }
        pieces.sort((a, b) => a[0] - b[0])
        return new Map(pieces.slice(0, TOWN_SLOTS).map(([, key, piece]) => [key, piece]))
    }

    /** Paint a view of the piece being baked; with all of them, put it in its slot of the atlas. */
    #step(): void {
        const job = this.#job
        if(!job) return
        job.bake.step()
        if(!job.bake.done) return
        const corner = slotCorner(job.slot)
        const { target, bounds } = job.bake
        const pixels = { width: target.size, height: TOWN_FRAME }
        this.#looks.albedo.write(corner.x, corner.y, { ...pixels, data: target.albedo })
        this.#looks.normal.write(corner.x, corner.y, { ...pixels, data: target.normal })
        const { piece, slot } = job
        const builder = this.#builder.clear()
        const card = { halfWidth: bounds.halfWidth, height: bounds.height, heading: 0 }
        addCard(builder, piece.x, piece.y, piece.z + bounds.bottom, card, slot, TOWN_BILLBOARD)
        const fade = new Crossfade()
        fade.replace(builder.build(this.#gpu, this.#looks.billboards))
        this.#baked.set(job.key, { slot, chunks: piece.chunks, fade, leaving: false })
        this.#job = null
        this.#cx = NaN
    }

    /** Begin to bake a piece, in a slot of the atlas. */
    #start(key: string, piece: Piece): Job {
        const template = new Template(builder => {
            const targets = { meshes: builder, billboards: builder, impostors: [] }
            for(const house of piece.houses){
                const moved = { ...house, x: house.x - piece.x, y: house.y - piece.y, z: house.z - piece.z }
                addHouseLook(targets, moved, 1)
            }
            for(const wall of piece.walls){
                const moved = {
                    ...wall,
                    x0: wall.x0 - piece.x,
                    y0: wall.y0 - piece.y,
                    x1: wall.x1 - piece.x,
                    y1: wall.y1 - piece.y,
                    z: wall.z - piece.z,
                }
                addWallLook(targets, moved, 1)
            }
        })
        const width = TOWN_FRAME * IMPOSTOR_VIEWS
        const target = {
            albedo: new Uint8Array(width * TOWN_FRAME * 4),
            normal: new Uint8Array(width * TOWN_FRAME * 4),
            size: width, frame: TOWN_FRAME, inset: TOWN_INSET,
        }
        const bake = new ViewBake(template, this.#looks.atlas, target)
        return { key, piece, slot: this.#free.pop()!, bake }
    }



    readonly #gpu: Gpu
    readonly #looks: TownLooks
    readonly #generator: WorldGenerator
    readonly #builder = new MeshBuilder()
    readonly #baked = new Map<string, Baked>()
    readonly #free = Array.from({ length: TOWN_SLOTS }, (_, slot) => TOWN_SLOTS - 1 - slot)

    /** The piece being baked, a view an update. */
    #job: Job | null = null

    /** The pieces wanted at the last look over, by key. */
    #lastWanted = new Map<string, Piece>()
    readonly #shownElse: (cx: number, cy: number) => boolean

    /** The chunk of the last look over, and whether pieces were left to bake then. */
    #cx = NaN
    #cy = NaN
    #pending = false
}

/** A town turns around the vertical, leaning a little toward an eye above. */
const TOWN_BILLBOARD = { mode: BILLBOARD_AXIS, tilt: 0.3, sway: false } as const

/** The buildings of a town, or of a piece of it, and the point they are seen around. */
interface Piece {
    readonly cx: number
    readonly cy: number
    readonly x: number
    readonly y: number
    readonly z: number
    readonly houses: readonly House[]
    readonly walls: readonly WallSegment[]

    /** The chunks its buildings stand in, by `cx:cy`. */
    readonly chunks: ReadonlySet<string>
}

function wholeOf(town: TownPlan): Piece {
    const { cx, cy } = chunkOf(town.x, town.y)
    const { houses, walls } = town
    return { cx, cy, x: town.x, y: town.y, z: town.z, houses, walls, chunks: chunksOf(houses, walls) }
}

/** The pieces of a town: the buildings whose middle is in each chunk, seen around the middle of the chunk. */
function piecesOf(town: TownPlan): Piece[] {
    const pieces = new Map<string, { cx: number, cy: number, houses: House[], walls: WallSegment[] }>()
    const pieceAt = (x: number, y: number): { houses: House[], walls: WallSegment[] } => {
        const { cx, cy } = chunkOf(x, y)
        const key = `${cx}:${cy}`
        let piece = pieces.get(key)
        if(!piece){
            piece = { cx, cy, houses: [], walls: [] }
            pieces.set(key, piece)
        }
        return piece
    }
    for(const house of town.houses) pieceAt(house.x, house.y).houses.push(house)
    for(const wall of town.walls) pieceAt((wall.x0 + wall.x1) / 2, (wall.y0 + wall.y1) / 2).walls.push(wall)
    return [...pieces.values()].map(piece => ({
        ...piece,
        x: (piece.cx + 0.5) * CHUNK_SIZE,
        y: (piece.cy + 0.5) * CHUNK_SIZE,
        z: town.z,
        chunks: chunksOf(piece.houses, piece.walls),
    }))
}

/** The chunks buildings stand in, by their middle, as `cx:cy`. */
function chunksOf(houses: readonly House[], walls: readonly WallSegment[]): Set<string> {
    const chunks = new Set<string>()
    const add = (x: number, y: number): void => {
        const { cx, cy } = chunkOf(x, y)
        chunks.add(`${cx}:${cy}`)
    }
    for(const house of houses) add(house.x, house.y)
    for(const wall of walls) add((wall.x0 + wall.x1) / 2, (wall.y0 + wall.y1) / 2)
    return chunks
}
