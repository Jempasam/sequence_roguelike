import type { BoxPart, CylinderPart, Look, Part, RoofPart } from "../structures/Structure"

/** How finely a building is made: inside and out, to walk in, or its outside only, simpler. */
export type BuildingDetail = "inside" | "outside"

/** The height of a floor of a house, the thickness of its walls, and its door. */
export const FLOOR_HEIGHT = 3
const WALL = 0.3
const DOOR_WIDTH = 1.3
const DOOR_HEIGHT = 2.3

/** The thickness of the rampart, the radius of its towers, and its gate. */
const RAMPART = 2.4
export const TOWER_RADIUS = 3
const GATE_WIDTH = 4
const GATE_HEIGHT = 5

const WALLS: readonly Look[] = ["plaster", "plaster", "planks"]
const ROOFS: readonly Look[] = ["roofTiles", "slate", "thatch"]

/**
 * The pieces of a house, in its own space: its middle at the origin on the ground, its front, where the door
 * is, toward -y, its width along x.
 *
 * @remarks
 * Inside, its walls have their thickness, the door is an opening a body walks through, and it has a floor,
 * a ceiling and windows on both faces of its walls. Outside, it is a plain block with its door and windows
 * laid on it. Both have the same roof of two slopes, its ridge along the width, and often a chimney.
 */
export function houseParts(
    width: number, depth: number, floors: number, variant: number, detail: BuildingDetail,
): Part[] {
    const w = width / 2
    const d = depth / 2
    const eaves = floors * FLOOR_HEIGHT
    const ridge = eaves + depth * 0.5
    const wall = WALLS[Math.floor(hash(variant, 1) * WALLS.length)]!
    const roof = ROOFS[Math.floor(hash(variant, 2) * ROOFS.length)]!
    const parts: Part[] = [box(-w - 0.15, -d - 0.15, -1, w + 0.15, d + 0.15, 0.05, "darkStone", false)]
    const door = DOOR_WIDTH / 2
    if(detail === "inside"){
        parts.push(
            box(-w, -d, 0.05, -door, -d + WALL, eaves, wall),
            box(door, -d, 0.05, w, -d + WALL, eaves, wall),
            box(-door, -d, DOOR_HEIGHT, door, -d + WALL, eaves, wall),
            box(-w, d - WALL, 0.05, w, d, eaves, wall),
            box(-w, -d + WALL, 0.05, -w + WALL, d - WALL, eaves, wall),
            box(w - WALL, -d + WALL, 0.05, w, d - WALL, eaves, wall),
            box(-w + WALL, -d + WALL, 0.05, w - WALL, d - WALL, 0.12, "planks", false),
            box(-w + WALL, -d + WALL, eaves - 0.15, w - WALL, d - WALL, eaves, "planks", false),
        )
        for(let floor = 1; floor < floors; floor++){
            const at = floor * FLOOR_HEIGHT
            parts.push(box(-w + WALL, -d + WALL, at - 0.15, w - WALL, d * 0.2, at, "planks", false))
        }
    } else {
        parts.push(box(-w, -d, 0.05, w, d, eaves, wall))
        parts.push(box(-door, -d - 0.04, 0.05, door, -d, DOOR_HEIGHT, "shadow", false))
    }
    // Windows on each floor, front and back, laid on both faces of the wall when it has an inside.
    for(let floor = 0; floor < floors; floor++){
        const low = floor * FLOOR_HEIGHT + 1.1
        for(const x of [-w * 0.55, w * 0.55]){
            for(const [y, inward] of [[-d, 1], [d, -1]] as const){
                parts.push(box(x - 0.5, y - inward * 0.04, low, x + 0.5, y, low + 1, "shadow", false))
                if(detail === "inside"){
                    const inner = y + inward * WALL
                    parts.push(box(x - 0.5, inner, low, x + 0.5, inner + inward * 0.04, low + 1, "shadow", false))
                }
            }
        }
    }
    parts.push(
        roofPart(-w, -d, w, d, eaves, ridge, wall, true),
        roofPart(-w - 0.5, -d - 0.5, w + 0.5, d + 0.5, eaves - 0.25, ridge + 0.25, roof, false),
    )
    if(hash(variant, 3) < 0.7) parts.push(box(w * 0.6 - 0.4, -0.4, eaves, w * 0.6 + 0.4, 0.4, ridge + 1.2, "darkStone"))
    return parts
}

/**
 * The pieces of a piece of rampart, in its own space: from a tower at the origin to the next along +x,
 * `length` away, its outside toward -y, on the ground.
 *
 * @remarks
 * Inside, its walk on top is a floor between two crenellated parapets, and its gate an arched opening a body
 * walks through. Outside, it is a plain block with one band of merlons, its gate laid on it. Its tower stands
 * at its start; the next piece brings the next one.
 */
export function wallParts(
    length: number, height: number, gate: boolean, detail: BuildingDetail,
): Part[] {
    const t = RAMPART / 2
    const parts: Part[] = []
    const middle = length / 2
    const gap = GATE_WIDTH / 2
    const spans: [number, number][] = gate ? [[0, middle - gap], [middle + gap, length]] : [[0, length]]
    for(const [from, to] of spans) parts.push(box(from, -t, -1, to, t, height, "ashlar"))
    if(gate){
        parts.push(box(middle - gap, -t, GATE_HEIGHT, middle + gap, t, height, "ashlar"))
        if(detail === "outside") parts.push(box(middle - gap, -t - 0.04, 0, middle + gap, -t, GATE_HEIGHT, "shadow", false))
    }
    if(detail === "inside"){
        for(const side of [-1, 1]){
            for(let at = 1; at < length - 1; at += 2.4){
                const y = side * (t - 0.3)
                parts.push(box(at - 0.6, y - 0.3, height, at + 0.6, y + 0.3, height + 1.3, "ashlar", false))
            }
        }
    } else {
        parts.push(box(0, -t, height, length, -t + 0.6, height + 1.1, "ashlar", false))
    }
    const sides = detail === "inside" ? 16 : 8
    parts.push(cylinder(0, 0, TOWER_RADIUS, TOWER_RADIUS * 0.92, -1, height + 3, "ashlar", sides))
    parts.push(cylinder(0, 0, TOWER_RADIUS + 0.5, 0, height + 3, height + 8, "slate", sides, false))
    return parts
}

/**
 * Push a body out of the solid pieces of a building standing at a point, turned by `yaw`, sideways.
 *
 * @param position - The feet of the body, moved if it was inside a piece.
 * @returns Was it moved?
 */
export function pushOutOfParts(
    parts: readonly Part[], x: number, y: number, z: number, yaw: number,
    position: { x: number, y: number, z: number }, radius: number,
): boolean {
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    const dx = position.x - x
    const dy = position.y - y
    const local = { x: dx * cos + dy * sin, y: -dx * sin + dy * cos, z: position.z - z }
    let moved = false
    for(const part of parts){
        if(!part.solid || part.shape === "roof") continue
        if(local.z >= part.maxZ || local.z + 1.8 <= part.minZ) continue
        if(part.shape === "cylinder") moved = outOfCylinder(part, local, radius) || moved
        else moved = outOfBox(part, local, radius) || moved
    }
    if(moved){
        position.x = x + local.x * cos - local.y * sin
        position.y = y + local.x * sin + local.y * cos
    }
    return moved
}

function outOfCylinder(part: CylinderPart, at: { x: number, y: number }, radius: number): boolean {
    const dx = at.x - part.x
    const dy = at.y - part.y
    const reach = part.radius + radius
    const distance = Math.hypot(dx, dy)
    if(distance >= reach) return false
    if(distance === 0) at.x += reach
    else {
        at.x = part.x + dx / distance * reach
        at.y = part.y + dy / distance * reach
    }
    return true
}

function outOfBox(part: BoxPart, at: { x: number, y: number }, radius: number): boolean {
    const minX = part.minX - radius
    const maxX = part.maxX + radius
    const minY = part.minY - radius
    const maxY = part.maxY + radius
    if(at.x <= minX || at.x >= maxX || at.y <= minY || at.y >= maxY) return false
    const least = Math.min(at.x - minX, maxX - at.x, at.y - minY, maxY - at.y)
    if(least === at.x - minX) at.x = minX
    else if(least === maxX - at.x) at.x = maxX
    else if(least === at.y - minY) at.y = minY
    else at.y = maxY
    return true
}

function roofPart(
    minX: number, minY: number, maxX: number, maxY: number, minZ: number, maxZ: number, look: Look,
    gable: boolean,
): RoofPart {
    return { shape: "roof", minX, minY, maxX, maxY, minZ, maxZ, ridge: "x", look, solid: gable }
}

function box(
    minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, look: Look,
    solid = true,
): BoxPart {
    return { shape: "box", minX, minY, minZ, maxX, maxY, maxZ, look, solid }
}

function cylinder(
    x: number, y: number, radius: number, topRadius: number, minZ: number, maxZ: number, look: Look,
    sides: number, solid = true,
): CylinderPart {
    return { shape: "cylinder", x, y, radius, topRadius, minZ, maxZ, look, sides, solid }
}

/** A number from 0 to 1 from a variant and a counter, the same each time. */
function hash(variant: number, k: number): number {
    const s = Math.sin(variant * 12.9898 + k * 78.233) * 43758.5453
    return s - Math.floor(s)
}
