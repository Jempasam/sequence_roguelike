import { MeshBuilder } from "../../../../engine/gpu"
import type { Gpu, Material, Model, Painter } from "../../../../engine/gpu"
import { hashCell } from "../../../../engine/math"
import type { ChunkStreamer } from "../../sim/world/ChunkStreamer"
import type { ImpostorBounds } from "../models/impostors"
import { addVillagerBillboard, addVillagerMesh } from "./townLooks"

/** How far the people are drawn as meshes, then as billboards, in metres. */
export const VILLAGER_MESH_REACH = 50
export const VILLAGER_REACH = 160

/** What the people are drawn with. */
export interface VillagerLooks {
    readonly things: Material
    readonly billboards: Material
    readonly impostors: readonly ImpostorBounds[]
}

/**
 * Draws the people out in the towns of the chunks held, where they are this frame: they move, so they are
 * built again each frame, a few boxes each near, a billboard of their impostor farther.
 */
export class VillagerRenderer {

    constructor(gpu: Gpu, looks: VillagerLooks){
        this.#gpu = gpu
        this.#looks = looks
    }


    /** How many triangles were drawn at the last frame. */
    public get triangles(): number { return this.#triangles }

    /** Build the people around a point, as they stand now. */
    public update(streamer: ChunkStreamer, x: number, y: number): void {
        for(const model of this.#models) model.dispose()
        const meshes = this.#meshes.clear()
        const billboards = this.#billboards.clear()
        const impostors = this.#looks.impostors
        for(const chunk of streamer.chunks.values()){
            for(const villager of chunk.villagers){
                if(!villager.out) continue
                const distance = Math.hypot(villager.x - x, villager.y - y)
                if(distance > VILLAGER_REACH) continue
                const z = streamer.heightAt(villager.x, villager.y)
                const variant = hashCell(0, Math.round(villager.house.x), Number(villager.id.split(":").pop()), 0)
                if(distance < VILLAGER_MESH_REACH) addVillagerMesh(meshes, villager, z, variant)
                else addVillagerBillboard(billboards, villager.x, villager.y, z, villager.yaw, impostors)
            }
        }
        this.#models = [
            ...meshes.build(this.#gpu, this.#looks.things),
            ...billboards.build(this.#gpu, this.#looks.billboards),
        ]
        this.#triangles = meshes.triangleCount + billboards.triangleCount
    }

    public draw(painter: Painter): void {
        for(const model of this.#models) painter.model(model)
    }


    readonly #gpu: Gpu
    readonly #looks: VillagerLooks
    readonly #meshes = new MeshBuilder()
    readonly #billboards = new MeshBuilder()
    #models: Model[] = []
    #triangles = 0
}
