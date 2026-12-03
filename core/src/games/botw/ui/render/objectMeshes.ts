import { Color } from "../../../../engine/math"
import type { MeshBuilder } from "../../../../engine/gpu"
import type { ObjectInstance } from "../../sim/objects/ObjectKind"
import { cactusTemplate } from "../models/cactus"
import { rockTemplate } from "../models/rocks"
import { treeTemplate } from "../models/trees"
import { surfaceOf } from "../textures/patterns"

const WHITE = new Color(1, 1, 1)
const IRON = new Color(0.32, 0.32, 0.35)
const EMBER = new Color(0.95, 0.5, 0.12)
const ASH = new Color(0.16, 0.15, 0.14)
const GOLD = new Color(0.95, 0.78, 0.3)
const FLAME = new Color(1, 0.85, 0.35)

const PLANKS = surfaceOf("planks") + 1
const BARK = surfaceOf("bark") + 1
const STONE = surfaceOf("darkStone") + 1

/** How finely an object is built: the most detailed, simpler, then a handful of triangles. */
export type ObjectDetail = 0 | 1 | 2

/**
 * Add an object of the world to a builder, where it stands, from its kind. Trees and rocks are copies of a
 * few shapes made once; the builder's transform is left set to the object.
 */
export function addObjectMesh(
    builder: MeshBuilder, object: ObjectInstance, detail: ObjectDetail, state?: string,
): void {
    builder.transform.identity().translate(object.x, object.y, object.z).rotateZ(object.yaw)
    builder.transform.scale(object.scale, object.scale, object.scale)
    switch(object.kind.id){
        case "tree": return addTree(builder, object, detail)
        case "rock": return rockTemplate(object.variant, detail).stamp(builder)
        case "cactus": return cactusTemplate(detail === 0 ? 0 : 1).stamp(builder)
        case "chest": return addChest(builder, state === "open")
        case "campfire": return addCampfire(builder, state === "lit")
        default: throw new Error(`There is no mesh for the objects of kind ${object.kind.id}.`)
    }
}

/** A fir for half the variants, a broadleaf tree for the other half. */
function addTree(builder: MeshBuilder, object: ObjectInstance, detail: ObjectDetail): void {
    const conifer = object.variant < 0.5
    const variant = (object.variant * 2) % 1
    treeTemplate(conifer ? "conifer" : "broadleaf", variant, detail).stamp(builder)
}

function addChest(builder: MeshBuilder, open: boolean): void {
    builder.surface = PLANKS
    builder.box(-0.5, -0.3, 0, 0.5, 0.3, 0.5, WHITE)
    builder.surface = 0
    // Bands of iron around it.
    builder.box(-0.52, -0.32, 0.05, -0.44, 0.32, 0.5, IRON)
    builder.box(0.44, -0.32, 0.05, 0.52, 0.32, 0.5, IRON)
    if(!open){
        builder.surface = PLANKS
        builder.box(-0.52, -0.32, 0.5, 0.52, 0.32, 0.65, WHITE)
        builder.surface = 0
        builder.box(-0.06, -0.34, 0.25, 0.06, -0.3, 0.45, IRON)
        return
    }
    // The lid turns up around its back edge, and the treasure shows over a plate of iron lining the chest.
    builder.box(-0.45, -0.25, 0.45, 0.45, 0.25, 0.52, GOLD)
    builder.box(-0.5, 0.26, 0.4, 0.5, 0.32, 0.52, IRON)
    builder.transform.translate(0, 0.32, 0.5).rotateX(-1.4)
    builder.surface = PLANKS
    builder.box(-0.52, -0.64, 0, 0.52, 0, 0.15, WHITE)
    builder.surface = 0
}

function addCampfire(builder: MeshBuilder, lit: boolean): void {
    builder.surface = STONE
    for(let i = 0; i < 8; i++){
        builder.transform.rotateZ(Math.PI / 4)
        builder.box(0.36, -0.1, 0, 0.56, 0.1, 0.18, WHITE)
    }
    builder.surface = 0
    builder.cylinder(0.32, 0.3, 0.05, 10, ASH)
    builder.surface = BARK
    builder.transform.rotateZ(0.5)
    for(let i = 0; i < 4; i++){
        builder.transform.rotateZ(Math.PI / 2)
        builder.box(-0.04, -0.06, 0.05, 0.42, 0.06, 0.17, WHITE)
    }
    builder.surface = 0
    if(!lit) return
    builder.cylinder(0.28, 0, 0.9, 8, EMBER)
    builder.transform.translate(0, 0, 0.1)
    builder.cylinder(0.16, 0, 0.8, 6, FLAME)
}
