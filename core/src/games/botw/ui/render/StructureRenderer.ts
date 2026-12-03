import { MeshBuilder } from "../../../../engine/gpu"
import type { Gpu, Material, Model, Painter } from "../../../../engine/gpu"
import type { Structure } from "../../sim/structures/Structure"
import { addParts } from "../models/parts"
import type { WorldGenerator } from "../../sim/world/WorldGenerator"

/** How far the buildings are drawn, in metres: they stand out on the horizon. */
export const STRUCTURE_REACH = 5000

/** How far the buildings are drawn in the near pass too, besides the far one. */
const NEAR_REACH = 700

/** How far the player goes before the set of buildings is looked over again. */
const REFRESH = 256

/** A building, as drawn. */
interface Drawn {
    readonly structure: Structure
    readonly models: Model[]
    readonly triangles: number
}

/**
 * Draws the large buildings of the world, near and far: each one a model of its own, built once it comes
 * within {@link STRUCTURE_REACH} and freed when it leaves.
 *
 * @remarks
 * A building is drawn in the far pass wherever it is, so it shows against the horizon, and also in the near
 * pass when it is close, so it lies over the ground drawn in detail.
 */
export class StructureRenderer {

    constructor(gpu: Gpu, material: Material, generator: WorldGenerator){
        this.#gpu = gpu
        this.#material = material
        this.#generator = generator
    }


    /** How many buildings are drawn. */
    public get count(): number { return this.#drawn.size }

    /** The triangles of the buildings drawn. */
    public get triangles(): number { return this.#triangles }

    /** Follow the player: build the buildings that came within reach, free the ones that left. */
    public update(x: number, y: number): void {
        this.#x = x
        this.#y = y
        if(this.#placed && Math.hypot(x - this.#refreshX, y - this.#refreshY) < REFRESH) return
        this.#placed = true
        this.#refreshX = x
        this.#refreshY = y
        const reach = STRUCTURE_REACH + REFRESH
        const seen = new Set<string>()
        for(const structure of this.#generator.structuresAround(x, y, reach)){
            if(Math.hypot(structure.x - x, structure.y - y) > reach) continue
            seen.add(structure.id)
            if(!this.#drawn.has(structure.id)) this.#drawn.set(structure.id, this.#build(structure))
        }
        for(const [id, drawn] of this.#drawn){
            if(seen.has(id)) continue
            for(const model of drawn.models) model.dispose()
            this.#drawn.delete(id)
        }
        this.#triangles = 0
        for(const drawn of this.#drawn.values()) this.#triangles += drawn.triangles
    }

    /**
     * Draw the buildings.
     *
     * @param near - Only the near ones, for the near pass?
     */
    public draw(painter: Painter, near: boolean): void {
        for(const { structure, models } of this.#drawn.values()){
            const distance = Math.hypot(structure.x - this.#x, structure.y - this.#y)
            if(distance > STRUCTURE_REACH || (near && distance > NEAR_REACH)) continue
            for(const model of models) painter.model(model)
        }
    }

    /** Free the geometry. */
    public dispose(): void {
        for(const drawn of this.#drawn.values()) for(const model of drawn.models) model.dispose()
        this.#drawn.clear()
    }


    readonly #gpu: Gpu
    readonly #material: Material
    readonly #generator: WorldGenerator
    readonly #builder = new MeshBuilder()
    readonly #drawn = new Map<string, Drawn>()
    #placed = false
    #refreshX = 0
    #refreshY = 0
    #x = 0
    #y = 0
    #triangles = 0

    #build(structure: Structure): Drawn {
        const builder = this.#builder.clear()
        builder.transform.identity()
        addParts(builder, structure.parts)
        const models = builder.build(this.#gpu, this.#material)
        return { structure, models, triangles: builder.triangleCount }
    }
}
