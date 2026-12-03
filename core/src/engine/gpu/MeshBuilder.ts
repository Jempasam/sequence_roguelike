import { Mat4 } from "../math"
import type { Color } from "../math"

import { MAX_VERTICES, RAW_VERTEX_SIZE } from "./Geometry"
import type { Gpu } from "./Gpu"
import type { Material } from "./Material"
import { Model } from "./Model"
import { Primitive } from "./Primitive"

/** The geometry of one {@link Model}, in the arrays {@link Model.create} takes. */
export interface MeshPart {
    /** The vertices, `RAW_VERTEX_SIZE` numbers each: `x, y, z, u, v, r, g, b, a`. */
    readonly vertices: number[]

    /** The normals, 4 numbers per vertex: `x, y, z`, and a spare 0. They go in `aData`. */
    readonly data: number[]

    /** The indices of the triangles. */
    readonly indices: number[]
}

/**
 * Builds the triangles of a lit 3D shape, as the vertices of a {@link Model} with their normals.
 *
 * @remarks
 * Every shape is written through {@link MeshBuilder.transform}, which moves and turns it: set it before each
 * shape, from `identity()`. The normals are turned by the same matrix and kept at unit length, which is right
 * for a rotation and a uniform scale, and only approximate for a stretch.
 *
 * A model holds at most `MAX_VERTICES` vertices, so a builder cuts its geometry into parts, never in the
 * middle of a shape, and {@link MeshBuilder.build} makes one model of each. The shapes are in the world of
 * the engine, `z` up.
 *
 * It builds for a shader with the `"floats"` data layout reading the normal from `aData`, such as the one of
 * {@link createLitMaterial}.
 */
export class MeshBuilder {


    /** Moves and turns what is added next. */
    public readonly transform = new Mat4()


    /** The parts holding something. */
    public get parts(): readonly MeshPart[] {
        return this.#parts.filter(part => part.indices.length > 0)
    }

    /** How many vertices were added. */
    public get vertexCount(): number {
        let count = 0
        for(const part of this.#parts) count += part.vertices.length / RAW_VERTEX_SIZE
        return count
    }

    /** How many triangles were added. */
    public get triangleCount(): number {
        let count = 0
        for(const part of this.#parts) count += part.indices.length / 3
        return count
    }

    /** Forget the geometry. The transform stays as it is. */
    public clear(): this {
        this.#parts = [newPart()]
        return this
    }


    //// By hand ////

    /**
     * Announce the vertices of a shape, so they land in the same part.
     *
     * @param vertexCount - How many vertices the shape adds before it is done.
     * @returns The index of its first vertex, to which its triangles are relative.
     * @throws {@link Error} When the shape alone has more vertices than a model holds.
     */
    public begin(vertexCount: number): number {
        if(vertexCount > MAX_VERTICES) {
            throw new Error(`A shape of ${vertexCount} vertices does not fit a model of ${MAX_VERTICES}.`)
        }
        let part = this.#parts[this.#parts.length - 1]
        if(part.vertices.length / RAW_VERTEX_SIZE + vertexCount > MAX_VERTICES){
            part = newPart()
            this.#parts.push(part)
        }
        return part.vertices.length / RAW_VERTEX_SIZE
    }

    /**
     * The surface of what is added next, a number a shader reads in the fourth component of `aData`: the
     * index of a material in an atlas, for instance. 0 by default.
     */
    public surface = 0

    /**
     * Add a vertex, moved by the transform, with its normal. The color is opaque, and the texture coordinates
     * those of {@link MeshBuilder.uv}, which the shapes set: in metres along their faces.
     */
    public vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, color: Color): void {
        this.point(x, y, z, nx, ny, nz, this.#u, this.#v, color.r, color.g, color.b, 1)
    }

    /** Set the texture coordinates of the vertices added next by {@link MeshBuilder.vertex}. */
    public uv(u: number, v: number): this {
        this.#u = u
        this.#v = v
        return this
    }

    /**
     * Add a vertex with everything given: its place and normal, moved by the transform, its texture
     * coordinates, and its color with an alpha, which a shader may read as something else than an opacity.
     */
    public point(
        x: number, y: number, z: number, nx: number, ny: number, nz: number,
        u: number, v: number, r: number, g: number, b: number, a: number,
    ): void {
        const part = this.#parts[this.#parts.length - 1]
        const e = this.transform.elements
        part.vertices.push(
            e[0] * x + e[4] * y + e[8] * z + e[12],
            e[1] * x + e[5] * y + e[9] * z + e[13],
            e[2] * x + e[6] * y + e[10] * z + e[14],
            u, v, r, g, b, a,
        )
        const tx = e[0] * nx + e[4] * ny + e[8] * nz
        const ty = e[1] * nx + e[5] * ny + e[9] * nz
        const tz = e[2] * nx + e[6] * ny + e[10] * nz
        const length = Math.hypot(tx, ty, tz) || 1
        part.data.push(tx / length, ty / length, tz / length, this.surface)
    }

    /**
     * Add a vertex as it is given: its place is not moved by the transform, and the four numbers of `aData`
     * are not a normal, for a shader that reads them as something else, such as the size of a billboard.
     */
    public raw(
        x: number, y: number, z: number, u: number, v: number, r: number, g: number, b: number, a: number,
        d0: number, d1: number, d2: number, d3: number,
    ): void {
        const part = this.#parts[this.#parts.length - 1]
        part.vertices.push(x, y, z, u, v, r, g, b, a)
        part.data.push(d0, d1, d2, d3)
    }

    /** Add a triangle, from the indices of its vertices as {@link MeshBuilder.begin} counted them. */
    public triangle(a: number, b: number, c: number): void {
        this.#parts[this.#parts.length - 1].indices.push(a, b, c)
    }


    //// Shapes ////

    /** An axis-aligned box, in its own space, with flat faces. */
    public box(
        minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, color: Color,
    ): void {
        const low = [minX, minY, minZ]
        const high = [maxX, maxY, maxZ]
        const point = [0, 0, 0]
        const normal = [0, 0, 0]
        let next = this.begin(24)
        for(let axis = 0; axis < 3; axis++){
            const u = (axis + 1) % 3
            const v = (axis + 2) % 3
            for(let side = 0; side < 2; side++){
                normal[0] = normal[1] = normal[2] = 0
                normal[axis] = side ? 1 : -1
                for(const [cu, cv] of BOX_CORNERS){
                    point[axis] = side ? high[axis] : low[axis]
                    point[u] = cu ? high[u] : low[u]
                    point[v] = cv ? high[v] : low[v]
                    // The texture runs along the face in metres, its v up the walls.
                    if(axis === 2) this.uv(point[0], point[1])
                    else this.uv(axis === 0 ? point[1] : point[0], point[2])
                    this.vertex(point[0], point[1], point[2], normal[0], normal[1], normal[2], color)
                }
                // The corners go counter-clockwise around +axis: the faces turned the other way are flipped.
                if(side){
                    this.triangle(next, next + 1, next + 2)
                    this.triangle(next, next + 2, next + 3)
                } else {
                    this.triangle(next, next + 2, next + 1)
                    this.triangle(next, next + 3, next + 2)
                }
                next += 4
            }
        }
    }

    /**
     * A cylinder standing on the xy plane, its axis along z from 0 to `height`. Two different radii make a
     * cone or a truncated cone, a top radius of 0 a point.
     *
     * @param capped - Are its ends closed? The sides are smooth, the caps flat.
     */
    public cylinder(
        bottomRadius: number, topRadius: number, height: number, segments: number, color: Color, capped = true,
    ): void {
        if(!(bottomRadius >= 0 && topRadius >= 0 && bottomRadius + topRadius > 0)) {
            throw new Error("A cylinder needs radii that are not negative, and not both zero.")
        }
        if(!(height > 0)) throw new Error(`A cylinder needs a positive height, not ${height}.`)
        if(!(Number.isInteger(segments) && segments >= 3)){
            throw new Error("A cylinder needs at least 3 segments.")
        }
        const bottomCap = capped && bottomRadius > 0
        const topCap = capped && topRadius > 0
        const caps = (bottomCap ? segments + 1 : 0) + (topCap ? segments + 1 : 0)
        const sideBase = this.begin(2 * (segments + 1) + caps)
        const slope = bottomRadius - topRadius
        // One more column than segments: the seam gets its own vertices, so the texture wraps without a jump.
        const around = Math.max(bottomRadius, topRadius) * 2 * Math.PI
        const side = Math.hypot(height, slope)
        for(let i = 0; i <= segments; i++){
            const angle = 2 * Math.PI * i / segments
            const c = Math.cos(angle)
            const s = Math.sin(angle)
            const u = around * i / segments
            const nx = height * c
            const ny = height * s
            this.uv(u, 0).vertex(bottomRadius * c, bottomRadius * s, 0, nx, ny, slope, color)
            this.uv(u, side).vertex(topRadius * c, topRadius * s, height, nx, ny, slope, color)
        }
        for(let i = 0; i < segments; i++){
            const j = i + 1
            this.triangle(sideBase + 2 * i, sideBase + 2 * j, sideBase + 2 * j + 1)
            if(topRadius > 0) this.triangle(sideBase + 2 * i, sideBase + 2 * j + 1, sideBase + 2 * i + 1)
        }
        let next = sideBase + 2 * (segments + 1)
        if(bottomCap) next = this.#cap(next, bottomRadius, 0, -1, segments, color)
        if(topCap) this.#cap(next, topRadius, height, 1, segments, color)
    }

    /** A sphere around the origin, smooth, its poles on the z axis. */
    public sphere(radius: number, segments: number, rings: number, color: Color): void {
        if(!(radius > 0)) throw new Error(`A sphere needs a positive radius, not ${radius}.`)
        if(!(Number.isInteger(segments) && segments >= 3)){
            throw new Error("A sphere needs at least 3 segments.")
        }
        if(!(Number.isInteger(rings) && rings >= 2)) throw new Error("A sphere needs at least 2 rings.")
        const base = this.begin((rings + 1) * segments)
        for(let ring = 0; ring <= rings; ring++){
            const latitude = Math.PI * ring / rings
            const z = Math.cos(latitude)
            const around = Math.sin(latitude)
            for(let i = 0; i < segments; i++){
                const angle = 2 * Math.PI * i / segments
                const nx = around * Math.cos(angle)
                const ny = around * Math.sin(angle)
                this.uv(radius * angle, radius * latitude)
                this.vertex(radius * nx, radius * ny, radius * z, nx, ny, z, color)
            }
        }
        for(let ring = 0; ring < rings; ring++){
            for(let i = 0; i < segments; i++){
                const j = (i + 1) % segments
                const a = base + ring * segments + i
                const b = base + ring * segments + j
                const c = base + (ring + 1) * segments + j
                const d = base + (ring + 1) * segments + i
                this.triangle(a, b, c)
                this.triangle(a, c, d)
            }
        }
    }


    //// Upload ////

    /**
     * Upload the geometry, a model for each part.
     *
     * @param material - The material to draw them with, whose shader has the `"floats"` data layout.
     * @throws {@link Error} When the shader of the material reads no normals.
     */
    public build(gpu: Gpu, material: Material): Model[] {
        if(material.shader.layout !== "floats"){
            throw new Error('A mesh carries its normals in aData: its material needs a shader with the "floats" layout.')
        }
        return this.parts.map(part => Model.create(gpu, {
            primitive: Primitive.TRIANGLES,
            vertices: part.vertices,
            indices: part.indices,
            data: part.data,
            material,
        }))
    }


    /** A flat disc closing an end of a cylinder: its center, then its rim. */
    #cap(base: number, radius: number, z: number, direction: number, segments: number, color: Color): number {
        this.uv(0, 0).vertex(0, 0, z, 0, 0, direction, color)
        for(let i = 0; i < segments; i++){
            const angle = 2 * Math.PI * i / segments
            const x = radius * Math.cos(angle)
            const y = radius * Math.sin(angle)
            this.uv(x, y).vertex(x, y, z, 0, 0, direction, color)
        }
        for(let i = 0; i < segments; i++) this.triangle(base, base + 1 + i, base + 1 + (i + 1) % segments)
        return base + segments + 1
    }

    #parts: MeshPart[] = [newPart()]
    #u = 0
    #v = 0
}

/** The corners of a face, in the order that goes around it. */
const BOX_CORNERS: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [1, 1], [0, 1]]

function newPart(): MeshPart {
    return { vertices: [], data: [], indices: [] }
}
