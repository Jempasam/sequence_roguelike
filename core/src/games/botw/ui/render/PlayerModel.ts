import { Color } from "../../../../engine/math"
import { MeshBuilder } from "../../../../engine/gpu"
import type { Gpu, Material, Model, Painter } from "../../../../engine/gpu"
import { HEIGHT, RADIUS } from "../../sim/physics"

const TUNIC = new Color(0.22, 0.45, 0.78)
const SKIN = new Color(0.9, 0.72, 0.58)
const SCARF = new Color(0.85, 0.25, 0.2)
const BELT = new Color(0.4, 0.28, 0.16)

/**
 * The traveler, as a few low-poly shapes: a tunic, a head, a belt and a scarf behind. It is built once,
 * facing -y, and drawn where the body is and turned to where it faces.
 */
export class PlayerModel {

    constructor(gpu: Gpu, material: Material){
        const builder = new MeshBuilder()
        const body = HEIGHT - 0.5
        builder.transform.identity()
        builder.cylinder(RADIUS, RADIUS * 0.8, body, 10, TUNIC)
        builder.transform.identity().translate(0, 0, body * 0.45)
        builder.cylinder(RADIUS * 1.05, RADIUS * 1.05, 0.1, 10, BELT)
        builder.transform.identity().translate(0, 0, HEIGHT - 0.28)
        builder.sphere(0.26, 10, 6, SKIN)
        // The scarf trails behind, to the +y side, so the front can be told from the back.
        builder.transform.identity().translate(0, RADIUS * 0.9, HEIGHT - 0.6)
        builder.box(-0.12, 0, -0.5, 0.12, 0.35, 0.05, SCARF)
        // A nose on the front, toward -y.
        builder.transform.identity().translate(0, -0.24, HEIGHT - 0.28)
        builder.box(-0.04, -0.1, -0.04, 0.04, 0, 0.04, SKIN)
        builder.transform.identity()
        this.#models = builder.build(gpu, material)
    }


    /**
     * Draw the traveler.
     *
     * @param yaw - The way it faces, as a heading.
     */
    public draw(painter: Painter, x: number, y: number, z: number, yaw: number): void {
        painter.push()
        painter.translate(x, y, z)
        painter.rotate(yaw)
        for(const model of this.#models) painter.model(model)
        painter.pop()
    }

    /** Free the geometry. */
    public dispose(): void {
        for(const model of this.#models) model.dispose()
    }


    readonly #models: Model[]
}
