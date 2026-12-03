/** The sorts of large buildings standing alone in the world; the towns are their own (`sim/town/`). */
export type StructureKind = "tower" | "castle"

/**
 * What a piece is made of, the name of a material of the world: `"ashlar"`, `"slate"`, `"plaster"`...
 * `"shadow"` is a dark opening: a window, a loophole, a doorway.
 */
export type Look = string

/** What every piece has. */
interface PartBase {
    readonly look: Look

    /** Does it stop a body? A decoration, a window or a roof overhead does not. */
    readonly solid: boolean
}

/** A box of a building, its sides along the axes, in world coordinates. */
export interface BoxPart extends PartBase {
    readonly shape: "box"
    readonly minX: number
    readonly minY: number
    readonly minZ: number
    readonly maxX: number
    readonly maxY: number
    readonly maxZ: number
}

/** An upright cylinder of a building, in world coordinates; a smaller top radius tapers it, 0 to a point. */
export interface CylinderPart extends PartBase {
    readonly shape: "cylinder"
    readonly x: number
    readonly y: number
    readonly radius: number
    readonly topRadius: number
    readonly minZ: number
    readonly maxZ: number

    /** How many sides it has: 4 makes a square spire. */
    readonly sides: number
}

/** A roof of two slopes over a box, its ridge along `x` or `y` at `maxZ`, its eaves at `minZ`. */
export interface RoofPart extends PartBase {
    readonly shape: "roof"
    readonly minX: number
    readonly minY: number
    readonly maxX: number
    readonly maxY: number
    readonly minZ: number
    readonly maxZ: number
    readonly ridge: "x" | "y"
}

/** A piece of a building: what it is drawn with, and, when solid, collided with. */
export type Part = BoxPart | CylinderPart | RoofPart

/** A building placed in the world. */
export interface Structure {
    /** A name for it that stays the same: its cell on the grid of the buildings. */
    readonly id: string
    readonly kind: StructureKind

    /** The middle of its footprint, and the height of the flattened ground it stands on. */
    readonly x: number
    readonly y: number
    readonly z: number

    /** The radius of the flat ground around its middle; the land blends back over {@link BLEND}. */
    readonly radius: number

    /** A number from 0 to 1 that varies one building from another of its kind. */
    readonly variant: number

    readonly parts: readonly Part[]
}

/** How far around the flat ground of a building the land blends back to its own height, in metres. */
export const BLEND = 40

/** The size of a cell of the grid on which buildings are placed, at most one a cell, in metres. */
export const STRUCTURE_CELL = 512

/** How far from the edge of its cell a building stands, so its ground never reaches the next cell. */
export const STRUCTURE_MARGIN = 100

/** The radius of the flat ground of each kind. */
export const STRUCTURE_RADIUS: Readonly<Record<StructureKind, number>> = { tower: 9, castle: 40 }

/**
 * The pieces of a building of a kind standing at a point, the same each time for a variant.
 *
 * @remarks
 * A tower is a tall tapering shaft of dark stone, with loopholes, a crenellated crown and a slate spire. A
 * castle is a square of crenellated walls with a gate to the south, a round tower at each corner and a keep
 * with windows.
 */
export function structureParts(
    kind: StructureKind, x: number, y: number, z: number, variant: number,
): Part[] {
    switch(kind){
        case "tower": return towerParts(x, y, z, variant)
        case "castle": return castleParts(x, y, z, variant)
    }
}

function towerParts(x: number, y: number, z: number, variant: number): Part[] {
    const base = z - 2
    const height = 22 + variant * 14
    const parts: Part[] = [
        cylinder(x, y, 5.5, 4.6, base, z + height, "darkStone", 16),
        cylinder(x, y, 6.2, 6.2, z + height, z + height + 1.2, "darkStone", 16),
        cylinder(x, y, 6.4, 0, z + height + 3.4, z + height + 12, "slate", 16, false),
    ]
    parts.push(...merlons(x, y, 6.2, z + height + 1.2, 1.4, 12, "darkStone"))
    // Loopholes up the shaft, on alternating sides.
    for(let k = 0; k < 6; k++){
        const at = z + 4 + k * (height - 6) / 6
        const angle = k * 2.1
        const t = (at - base) / (height + 2)
        const r = 5.5 + (4.6 - 5.5) * t
        const ox = x + Math.cos(angle) * r
        const oy = y + Math.sin(angle) * r
        parts.push(box(ox - 0.25, oy - 0.25, at, ox + 0.25, oy + 0.25, at + 1.6, "shadow", false))
    }
    return parts
}

function castleParts(x: number, y: number, z: number, variant: number): Part[] {
    const base = z - 2
    const half = 26
    const wall = 9 + variant * 3
    const thick = 2
    const gate = 4
    const top = z + wall
    const parts: Part[] = [
        box(x - half, y - half, base, x + half, y - half + thick, top, "ashlar"),
        box(x - half, y - half, base, x - half + thick, y + half, top, "ashlar"),
        box(x + half - thick, y - half, base, x + half, y + half, top, "ashlar"),
        box(x - half, y + half - thick, base, x - gate, y + half, top, "ashlar"),
        box(x + gate, y + half - thick, base, x + half, y + half, top, "ashlar"),
        box(x - gate, y + half - thick, z + 6, x + gate, y + half, top, "ashlar"),
        // The gate: a dark passage, and a portcullis half raised.
        box(x - gate + 0.2, y + half - thick - 0.05, z, x + gate - 0.2, y + half + 0.05, z + 6, "shadow", false),
        box(x - gate, y + half - 1.2, z + 3.5, x + gate, y + half - 0.9, z + 6, "planks", false),
        // The keep, its windows, and its spire.
        box(x - 8, y - 12, base, x + 8, y + 2, top + 10, "ashlar"),
        cylinder(x, y - 5, 11.5, 0, top + 10, top + 19, "slate", 4, false),
    ]
    // Battlements along the walls, the gate included.
    for(const side of [-1, 1]){
        parts.push(...battlement(x - half, y + side * (half - thick / 2), x + half, top, "x"))
        parts.push(...battlement(x + side * (half - thick / 2), y - half, y + half, top, "y"))
    }
    for(let level = 0; level < 3; level++){
        const at = base + 6 + level * 6
        for(const wx of [-4, 0, 4]){
            parts.push(box(x + wx - 0.6, y + 2, at, x + wx + 0.6, y + 2.08, at + 2.2, "shadow", false))
        }
        parts.push(box(x - 8.08, y - 7, at, x - 8, y - 5.8, at + 2.2, "shadow", false))
        parts.push(box(x + 8, y - 7, at, x + 8.08, y - 5.8, at + 2.2, "shadow", false))
    }
    for(const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]){
        const cx = x + sx * (half - 1)
        const cy = y + sy * (half - 1)
        const towerTop = top + 5
        parts.push(cylinder(cx, cy, 4.5, 4.3, base, towerTop, "ashlar", 16))
        parts.push(cylinder(cx, cy, 5.1, 0, towerTop + 0.4, towerTop + 8, "slate", 16, false))
        parts.push(box(cx - 0.3, cy + sy * 4.35 - 0.3, top - 2, cx + 0.3, cy + sy * 4.35 + 0.3, top, "shadow", false))
    }
    return parts
}

/** Merlons in a ring on top of a round tower. */
function merlons(
    x: number, y: number, radius: number, z: number, height: number, count: number, look: Look,
): Part[] {
    const parts: Part[] = []
    for(let i = 0; i < count; i++){
        const angle = i / count * 2 * Math.PI
        const mx = x + Math.cos(angle) * (radius - 0.4)
        const my = y + Math.sin(angle) * (radius - 0.4)
        parts.push(box(mx - 0.5, my - 0.5, z, mx + 0.5, my + 0.5, z + height, look, false))
    }
    return parts
}

/** Merlons along the top of a wall, from one end to the other along an axis. */
function battlement(x0: number, y0: number, to: number, z: number, along: "x" | "y"): Part[] {
    const parts: Part[] = []
    const from = along === "x" ? x0 : y0
    for(let at = from + 1; at < to - 1; at += 2.4){
        if(along === "x") parts.push(box(at - 0.6, y0 - 0.9, z, at + 0.6, y0 + 0.9, z + 1.4, "ashlar", false))
        else parts.push(box(x0 - 0.9, at - 0.6, z, x0 + 0.9, at + 0.6, z + 1.4, "ashlar", false))
    }
    return parts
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

/**
 * Push a body out of the solid pieces of a building, sideways: the pieces it stands below the top of.
 *
 * @param position - The feet of the body, moved if it was inside a piece.
 * @returns Was it moved?
 */
export function pushOutOfStructure(
    structure: Structure, position: { x: number, y: number, z: number }, radius: number,
): boolean {
    let moved = false
    for(const part of structure.parts){
        if(!part.solid || part.shape === "roof") continue
        if(position.z >= part.maxZ || position.z + 1.8 <= part.minZ) continue
        if(part.shape === "cylinder"){
            const dx = position.x - part.x
            const dy = position.y - part.y
            const reach = part.radius + radius
            const distance = Math.hypot(dx, dy)
            if(distance >= reach) continue
            if(distance === 0) position.x += reach
            else {
                position.x = part.x + dx / distance * reach
                position.y = part.y + dy / distance * reach
            }
            moved = true
            continue
        }
        const minX = part.minX - radius
        const maxX = part.maxX + radius
        const minY = part.minY - radius
        const maxY = part.maxY + radius
        if(position.x <= minX || position.x >= maxX || position.y <= minY || position.y >= maxY) continue
        const left = position.x - minX
        const right = maxX - position.x
        const up = position.y - minY
        const down = maxY - position.y
        const least = Math.min(left, right, up, down)
        if(least === left) position.x = minX
        else if(least === right) position.x = maxX
        else if(least === up) position.y = minY
        else position.y = maxY
        moved = true
    }
    return moved
}
