import { describe, expect, test } from "vitest"
import { MAX_VERTICES } from "@game/core-src/engine/gpu/Geometry"
import { MeshBuilder } from "@game/core-src/engine/gpu/MeshBuilder"
import { Color } from "@game/core-src/engine/math/Color"

// --- Fixture builders ---

const WHITE = new Color(1, 1, 1)

function normalOf(builder: MeshBuilder, vertex: number): [number, number, number] {
    const data = builder.parts[0].data
    return [data[vertex * 4], data[vertex * 4 + 1], data[vertex * 4 + 2]]
}

function positionOf(builder: MeshBuilder, vertex: number): [number, number, number] {
    const vertices = builder.parts[0].vertices
    return [vertices[vertex * 9], vertices[vertex * 9 + 1], vertices[vertex * 9 + 2]]
}

// --- Tests ---

describe("MeshBuilder.box", () => {
    test("a box → 24 vertices and 12 triangles, each normal of unit length", () => {
        const builder = new MeshBuilder()
        builder.box(0, 0, 0, 1, 2, 3, WHITE)
        expect(builder.vertexCount).toBe(24)
        expect(builder.triangleCount).toBe(12)
        for(let i = 0; i < 24; i++) {
            expect(Math.hypot(...normalOf(builder, i))).toBeCloseTo(1, 6)
        }
    })

    test("a box → each face normal points away from the center", () => {
        const builder = new MeshBuilder()
        builder.box(-1, -1, -1, 1, 1, 1, WHITE)
        for(let i = 0; i < 24; i++){
            const [x, y, z] = positionOf(builder, i)
            const [nx, ny, nz] = normalOf(builder, i)
            expect(x * nx + y * ny + z * nz).toBeCloseTo(1, 6)
        }
    })

    test("a box → every triangle winds the way its normal points", () => {
        const builder = new MeshBuilder()
        builder.box(0, 0, 0, 1, 1, 1, WHITE)
        const { indices } = builder.parts[0]
        for(let t = 0; t < indices.length; t += 3){
            const a = positionOf(builder, indices[t])
            const b = positionOf(builder, indices[t + 1])
            const c = positionOf(builder, indices[t + 2])
            const n = normalOf(builder, indices[t])
            const cross = [
                (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
                (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
                (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
            ]
            expect(cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2]).toBeGreaterThan(0)
        }
    })
})

describe("MeshBuilder.transform", () => {
    test("translated → positions move, normals do not", () => {
        const builder = new MeshBuilder()
        builder.transform.translate(10, 20, 30)
        builder.box(0, 0, 0, 1, 1, 1, WHITE)
        const [x, y, z] = positionOf(builder, 0)
        expect(x).toBeGreaterThanOrEqual(10)
        expect(y).toBeGreaterThanOrEqual(20)
        expect(z).toBeGreaterThanOrEqual(30)
        expect(Math.abs(normalOf(builder, 0)[0]) + Math.abs(normalOf(builder, 0)[1])
            + Math.abs(normalOf(builder, 0)[2])).toBeCloseTo(1, 6)
    })

    test("rotated a quarter turn around y → a normal along z turns to x", () => {
        const builder = new MeshBuilder()
        builder.transform.rotateY(Math.PI / 2)
        const base = builder.begin(1)
        builder.vertex(0, 0, 0, 0, 0, 1, WHITE)
        builder.triangle(0, 0, 0)
        expect(base).toBe(0)
        const [nx, ny, nz] = normalOf(builder, 0)
        expect(nx).toBeCloseTo(1, 6)
        expect(ny).toBeCloseTo(0, 6)
        expect(nz).toBeCloseTo(0, 6)
    })

    test("scaled by 2 → normals still of unit length", () => {
        const builder = new MeshBuilder()
        builder.transform.scale(2, 2, 2)
        builder.sphere(1, 8, 4, WHITE)
        for(let i = 0; i < builder.vertexCount; i++) {
            expect(Math.hypot(...normalOf(builder, i))).toBeCloseTo(1, 6)
        }
    })
})

describe("MeshBuilder.cylinder", () => {
    test("a capped cylinder → sides and both caps", () => {
        const builder = new MeshBuilder()
        builder.cylinder(1, 1, 2, 8, WHITE)
        expect(builder.vertexCount).toBe(2 * 9 + 9 + 9)
        expect(builder.triangleCount).toBe(2 * 8 + 8 + 8)
    })

    test("a cone → no top cap, one triangle per side segment", () => {
        const builder = new MeshBuilder()
        builder.cylinder(1, 0, 2, 8, WHITE)
        expect(builder.vertexCount).toBe(2 * 9 + 9)
        expect(builder.triangleCount).toBe(8 + 8)
    })

    test("a cylinder → its texture runs around it in metres, the seam doubled", () => {
        const builder = new MeshBuilder()
        builder.cylinder(1, 1, 2, 8, WHITE, false)
        const [part] = builder.parts
        const u = (i: number): number => part.vertices[i * 9 + 3]
        const v = (i: number): number => part.vertices[i * 9 + 4]
        expect(u(0)).toBe(0)
        expect(u(16)).toBeCloseTo(2 * Math.PI, 6)
        expect(v(1)).toBeCloseTo(2, 6)
    })

    test("the surface → carried in the fourth component of the data", () => {
        const builder = new MeshBuilder()
        builder.surface = 5
        builder.box(0, 0, 0, 1, 1, 1, WHITE)
        expect(builder.parts[0].data[3]).toBe(5)
    })

    test("side normals → horizontal for a straight cylinder, tilted up for a cone", () => {
        const straight = new MeshBuilder()
        straight.cylinder(1, 1, 2, 8, WHITE, false)
        expect(normalOf(straight, 0)[2]).toBeCloseTo(0, 6)
        const cone = new MeshBuilder()
        cone.cylinder(1, 0, 2, 8, WHITE, false)
        expect(normalOf(cone, 0)[2]).toBeGreaterThan(0)
    })

    test("both radii zero → throws", () => {
        expect(() => new MeshBuilder().cylinder(0, 0, 1, 8, WHITE)).toThrow()
    })

    test("fewer than 3 segments → throws", () => {
        expect(() => new MeshBuilder().cylinder(1, 1, 1, 2, WHITE)).toThrow()
    })
})

describe("MeshBuilder.sphere", () => {
    test("every vertex → at the radius from the center, its normal pointing outward", () => {
        const builder = new MeshBuilder()
        builder.sphere(2, 12, 6, WHITE)
        for(let i = 0; i < builder.vertexCount; i++){
            const [x, y, z] = positionOf(builder, i)
            const [nx, ny, nz] = normalOf(builder, i)
            expect(Math.hypot(x, y, z)).toBeCloseTo(2, 5)
            expect(x * nx + y * ny + z * nz).toBeCloseTo(2, 5)
        }
    })

    test("indices → all inside the vertices", () => {
        const builder = new MeshBuilder()
        builder.sphere(1, 12, 6, WHITE)
        for(const index of builder.parts[0].indices) expect(index).toBeLessThan(builder.vertexCount)
    })
})

describe("MeshBuilder parts", () => {
    test("shapes past the limit of a model → a second part, no shape cut in two", () => {
        const builder = new MeshBuilder()
        const perShape = 24
        const shapes = Math.floor(MAX_VERTICES / perShape) + 3
        for(let i = 0; i < shapes; i++) builder.box(0, 0, 0, 1, 1, 1, WHITE)
        expect(builder.parts.length).toBe(2)
        for(const part of builder.parts){
            expect(part.vertices.length / 9).toBeLessThanOrEqual(MAX_VERTICES)
            expect(part.vertices.length / 9 % perShape).toBe(0)
            for(const index of part.indices) expect(index).toBeLessThan(part.vertices.length / 9)
        }
    })

    test("a shape bigger than a model → throws", () => {
        expect(() => new MeshBuilder().begin(MAX_VERTICES + 1)).toThrow()
    })

    test("clear → nothing left", () => {
        const builder = new MeshBuilder()
        builder.box(0, 0, 0, 1, 1, 1, WHITE)
        builder.clear()
        expect(builder.vertexCount).toBe(0)
        expect(builder.parts).toHaveLength(0)
    })
})
