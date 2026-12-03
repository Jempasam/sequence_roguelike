import { BILLBOARD_ALL_BUT_AXIS, BILLBOARD_AXIS } from "../../../../engine/gpu"
import type { MeshBuilder } from "../../../../engine/gpu"
import { wallParts } from "../../sim/town/buildings"
import type { House, WallSegment } from "../../sim/town/Town"
import { WALL_HEIGHT } from "../../sim/town/Town"
import type { VillagerObject } from "../../sim/town/TownObjects"
import { houseImpostor, VILLAGER_IMPOSTOR, WALL_IMPOSTOR } from "../models/impostors"
import type { ImpostorBounds } from "../models/impostors"
import { addParts } from "../models/parts"
import { houseTemplate, villagerTemplate, WALL_IMPOSTOR_LENGTH } from "../models/town"
import { addBillboard, addCard } from "./billboardMeshes"
import type { BillboardStyle } from "./billboardMeshes"
import type { LookTargets } from "./objectLods"

/** A house turns around the vertical, leaning a little toward an eye above. */
const HOUSE_BILLBOARD: BillboardStyle = { mode: BILLBOARD_AXIS, tilt: 0.25, sway: false }

/**
 * A piece of rampart is a card laid on the ground along it: it never turns around the vertical, only leans
 * a little toward the eye, so it does not vanish seen from aside.
 */
const WALL_CARD: BillboardStyle = { mode: BILLBOARD_ALL_BUT_AXIS, tilt: 0.2, sway: false }

/** A person turns around the vertical. */
const VILLAGER_BILLBOARD: BillboardStyle = { mode: BILLBOARD_AXIS, tilt: 0.2, sway: false }

/**
 * Add a house at a level of `OBJECT_LOD`: with its inside, then its outside only, then a billboard of its
 * impostor.
 */
export function addHouseLook(targets: LookTargets, house: House, level: number): void {
    if(level >= 3){
        addHouseBillboard(targets.billboards, house, targets.impostors)
        return
    }
    const builder = targets.meshes
    builder.transform.identity().translate(house.x, house.y, house.z).rotateZ(house.yaw)
    houseTemplate(house, level === 0 ? "inside" : "outside").stamp(builder)
    builder.transform.identity()
}

/** Add the billboard of the impostor of a house, as it is seen from afar. */
export function addHouseBillboard(
    builder: MeshBuilder, house: House, impostors: readonly ImpostorBounds[],
): void {
    const { impostor, scale } = houseImpostor(house)
    const placed = { x: house.x, y: house.y, z: house.z, yaw: house.yaw, scale }
    addBillboard(builder, placed, impostor, impostors[impostor]!, HOUSE_BILLBOARD)
}

/**
 * Add a piece of rampart at a level of `OBJECT_LOD`: with its walk and its open gate, then a plain block,
 * then a card of its impostor.
 */
export function addWallLook(targets: LookTargets, wall: WallSegment, level: number): void {
    if(level >= 3){
        addWallCard(targets.billboards, wall, targets.impostors)
        return
    }
    const builder = targets.meshes
    const length = Math.hypot(wall.x1 - wall.x0, wall.y1 - wall.y0)
    const angle = Math.atan2(wall.y1 - wall.y0, wall.x1 - wall.x0)
    builder.transform.identity().translate(wall.x0, wall.y0, wall.z).rotateZ(angle)
    addParts(builder, wallParts(length, wall.height, wall.gate, level === 0 ? "inside" : "outside"))
    builder.transform.identity()
}

/** Add the card of a piece of rampart: a rectangle on the ground along it, as long as it is. */
export function addWallCard(
    builder: MeshBuilder, wall: WallSegment, impostors: readonly ImpostorBounds[],
): void {
    const bounds = impostors[WALL_IMPOSTOR]!
    const length = Math.hypot(wall.x1 - wall.x0, wall.y1 - wall.y0)
    const stretch = length / WALL_IMPOSTOR_LENGTH
    const card = {
        halfWidth: bounds.halfWidth * stretch,
        height: bounds.height * wall.height / WALL_HEIGHT,
        heading: Math.atan2(wall.y1 - wall.y0, wall.x1 - wall.x0),
    }
    const x = (wall.x0 + wall.x1) / 2
    const y = (wall.y0 + wall.y1) / 2
    addCard(builder, x, y, wall.z + bounds.bottom, card, WALL_IMPOSTOR, WALL_CARD)
}

/** Add a person near, as a mesh, where they stand. */
export function addVillagerMesh(
    builder: MeshBuilder, villager: VillagerObject, z: number, variant: number,
): void {
    builder.transform.identity().translate(villager.x, villager.y, z).rotateZ(villager.yaw)
    villagerTemplate(variant).stamp(builder)
    builder.transform.identity()
}

/** Add a person farther, as a billboard of their impostor, at a place and a heading. */
export function addVillagerBillboard(
    builder: MeshBuilder, x: number, y: number, z: number, yaw: number, impostors: readonly ImpostorBounds[],
): void {
    const placed = { x, y, z, yaw, scale: 1 }
    addBillboard(builder, placed, VILLAGER_IMPOSTOR, impostors[VILLAGER_IMPOSTOR]!, VILLAGER_BILLBOARD)
}
