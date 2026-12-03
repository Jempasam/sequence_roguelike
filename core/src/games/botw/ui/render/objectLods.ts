import { BILLBOARD_AXIS } from "../../../../engine/gpu"
import type { MeshBuilder } from "../../../../engine/gpu"
import type { LodConfig } from "../../sim/lod/LodPolicy"
import type { ObjectInstance } from "../../sim/objects/ObjectKind"
import { CACTUS_IMPOSTOR, rockImpostor, treeImpostor } from "../models/impostors"
import type { ImpostorBounds } from "../models/impostors"
import { addBillboard } from "./billboardMeshes"
import type { BillboardStyle } from "./billboardMeshes"
import { addObjectMesh } from "./objectMeshes"
import type { ObjectDetail } from "./objectMeshes"

/**
 * The levels of the objects of a chunk, from the distance of its center: the finest mesh, a simpler one, the
 * simplest, then billboards up to where the chunk is freed. A whole chunk changes level at once.
 */
export const OBJECT_LOD: LodConfig = { distances: [70, 140, 220], hysteresis: 12 }

/** How many levels {@link OBJECT_LOD} makes. */
export const OBJECT_LEVELS = OBJECT_LOD.distances.length + 1

/** Where the looks of the objects of a chunk are added. */
export interface LookTargets {
    /** The meshes, for the material of the surfaces. */
    readonly meshes: MeshBuilder

    /** The billboards, for the material of the billboards. */
    readonly billboards: MeshBuilder

    /** Where each shape stands in its impostor. */
    readonly impostors: readonly ImpostorBounds[]
}

/** How an object is drawn at a level of detail. */
export interface ObjectLook {
    /** Add the object, in a state the player left it in, if any. */
    add(targets: LookTargets, object: ObjectInstance, state?: string): void
}

/** A mesh of a detail. */
class MeshLook implements ObjectLook {

    constructor(detail: ObjectDetail){
        this.#detail = detail
    }


    public add(targets: LookTargets, object: ObjectInstance, state?: string): void {
        addObjectMesh(targets.meshes, object, this.#detail, state)
    }


    readonly #detail: ObjectDetail
}

/** A billboard of the impostor an object is given. */
class BillboardLook implements ObjectLook {

    constructor(impostorOf: (object: ObjectInstance) => number, style: BillboardStyle){
        this.#impostorOf = impostorOf
        this.#style = style
    }


    public add(targets: LookTargets, object: ObjectInstance): void {
        const impostor = this.#impostorOf(object)
        addBillboard(targets.billboards, object, impostor, targets.impostors[impostor], this.#style)
    }


    readonly #impostorOf: (object: ObjectInstance) => number
    readonly #style: BillboardStyle
}

const MESH_0 = new MeshLook(0)
const MESH_1 = new MeshLook(1)
const MESH_2 = new MeshLook(2)

/** The impostor of a tree: a fir for half the variants, a broadleaf tree for the other half. */
function treeImpostorOf(object: ObjectInstance): number {
    return treeImpostor(object.variant < 0.5, (object.variant * 2) % 1)
}

/** Trees turn around their trunk, leaning a little toward an eye above, and sway. */
const TREE_BILLBOARD = new BillboardLook(treeImpostorOf, { mode: BILLBOARD_AXIS, tilt: 0.25, sway: true })
const ROCK_BILLBOARD = new BillboardLook(
    object => rockImpostor(object.variant),
    { mode: BILLBOARD_AXIS, tilt: 0.4, sway: false },
)
const CACTUS_BILLBOARD = new BillboardLook(
    () => CACTUS_IMPOSTOR,
    { mode: BILLBOARD_AXIS, tilt: 0.25, sway: false },
)

/** The look of each kind at each level of {@link OBJECT_LOD}, `null` where it is not drawn. */
const CHAINS: Readonly<Record<string, readonly (ObjectLook | null)[]>> = {
    tree: [MESH_0, MESH_1, MESH_2, TREE_BILLBOARD],
    rock: [MESH_0, MESH_1, MESH_2, ROCK_BILLBOARD],
    cactus: [MESH_0, MESH_1, CACTUS_BILLBOARD, CACTUS_BILLBOARD],
    chest: [MESH_0, MESH_0, null, null],
    campfire: [MESH_0, MESH_0, null, null],
}

/**
 * How an object beyond the chunks held is drawn alone, `null` when it is not drawn there at all: only
 * trees are seen so far.
 */
export function farLookOf(object: ObjectInstance): ObjectLook | null {
    return object.kind.id === "tree" ? TREE_BILLBOARD : null
}

/**
 * How an object is drawn at a level of {@link OBJECT_LOD}, or `null` when it is not drawn at it.
 *
 * @throws {@link Error} When its kind has no looks.
 */
export function lookOf(object: ObjectInstance, level: number): ObjectLook | null {
    const chain = CHAINS[object.kind.id]
    if(!chain) throw new Error(`There are no looks for the objects of kind ${object.kind.id}.`)
    return chain[Math.min(level, chain.length - 1)]
}
