import { Color, Mat4 } from "../../../../engine/math"
import type { MeshBuilder } from "../../../../engine/gpu"
import type { Part, RoofPart } from "../../sim/structures/Structure"
import { surfaceOf } from "../textures/patterns"

const WHITE = new Color(1, 1, 1)
const SHADOW = new Color(0.04, 0.035, 0.03)

/**
 * Add the pieces of a building to a builder, each of its material, moved by the builder's transform as it
 * is on the call, which is left as it was.
 */
export function addParts(builder: MeshBuilder, parts: readonly Part[]): void {
    const placed = PLACED.copyFrom(builder.transform)
    for(const part of parts){
        builder.transform.copyFrom(placed)
        const shadow = part.look === "shadow"
        builder.surface = shadow ? 0 : surfaceOf(part.look) + 1
        const color = shadow ? SHADOW : WHITE
        if(part.shape === "box"){
            builder.box(part.minX, part.minY, part.minZ, part.maxX, part.maxY, part.maxZ, color)
        } else if(part.shape === "cylinder"){
            builder.transform.translate(part.x, part.y, part.minZ)
            // A square spire is turned so its sides follow the walls under it.
            if(part.sides === 4) builder.transform.rotateZ(Math.PI / 4)
            builder.cylinder(
                part.radius, part.topRadius, part.maxZ - part.minZ, part.sides, color, part.topRadius > 0,
            )
        } else {
            addRoof(builder, part)
        }
    }
    builder.surface = 0
    builder.transform.copyFrom(placed)
}

const PLACED = new Mat4()

/**
 * A roof of two slopes, or, for a solid roof part, the two gables closing its ends under the slopes. The
 * texture runs along the ridge and down the slopes, in metres.
 */
function addRoof(builder: MeshBuilder, roof: RoofPart): void {
    const { minX, minY, maxX, maxY, minZ, maxZ, ridge } = roof
    // In the frame of the roof: `a` along the ridge, `b` across it.
    const along = ridge === "x"
    const [a0, a1, b0, b1] = along ? [minX, maxX, minY, maxY] : [minY, maxY, minX, maxX]
    const mid = (b0 + b1) / 2
    const at = (a: number, b: number): [number, number] => along ? [a, b] : [b, a]
    const rise = maxZ - minZ
    const run = (b1 - b0) / 2
    const slope = Math.hypot(rise, run)
    if(!roof.solid){
        for(const side of [-1, 1]){
            const eave = side < 0 ? b0 : b1
            // The normal leans out and up from the slope.
            const nb = side * rise / slope
            const nz = run / slope
            const [nx, ny] = at(0, nb)
            const base = builder.begin(4)
            const corner = (a: number, b: number, z: number, u: number, v: number): void => {
                const [x, y] = at(a, b)
                builder.point(x, y, z, nx, ny, nz, u, v, 1, 1, 1, 1)
            }
            corner(a0, eave, minZ, a0, 0)
            corner(a1, eave, minZ, a1, 0)
            corner(a1, mid, maxZ, a1, slope)
            corner(a0, mid, maxZ, a0, slope)
            builder.triangle(base, base + 1, base + 2)
            builder.triangle(base, base + 2, base + 3)
        }
        return
    }
    for(const end of [a0, a1]){
        const [nx, ny] = at(end === a0 ? -1 : 1, 0)
        const base = builder.begin(3)
        const corner = (b: number, z: number): void => {
            const [x, y] = at(end, b)
            builder.point(x, y, z, nx, ny, 0, b, z, 1, 1, 1, 1)
        }
        corner(b0, minZ)
        corner(b1, minZ)
        corner(mid, maxZ)
        builder.triangle(base, base + 1, base + 2)
    }
}
