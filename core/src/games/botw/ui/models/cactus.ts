import { Color } from "../../../../engine/math"
import type { MeshBuilder } from "../../../../engine/gpu"
import { Template, TemplateCache } from "./Template"

const CACTUS = new Color(0.3, 0.5, 0.28)
const CACTUS_RIB = new Color(0.24, 0.42, 0.22)

/** How finely a cactus is built: with its ribs, or a plain column. */
export type CactusDetail = 0 | 1

const CACHE = new TemplateCache<CactusDetail>(detail => new Template(builder => buildCactus(builder, detail)))

/** The shape of a cactus, built once per detail. */
export function cactusTemplate(detail: CactusDetail): Template {
    return CACHE.get(detail)
}

/** A column with ribs down its sides and an arm raised from its middle. */
function buildCactus(builder: MeshBuilder, detail: CactusDetail): void {
    builder.transform.identity()
    builder.cylinder(0.3, 0.26, 2.2, detail === 0 ? 10 : 6, CACTUS)
    if(detail === 0){
        for(let i = 0; i < 6; i++){
            builder.transform.rotateZ(Math.PI / 3)
            builder.box(0.26, -0.03, 0.05, 0.33, 0.03, 2.1, CACTUS_RIB)
        }
    }
    builder.transform.identity().translate(0.3, 0, 1.0)
    builder.box(0, -0.12, 0, 0.5, 0.12, 0.24, CACTUS)
    builder.box(0.38, -0.12, 0, 0.62, 0.12, 0.9, CACTUS)
    builder.transform.identity()
}
