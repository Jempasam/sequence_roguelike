import { describe, expect, test } from "vitest"
import { ArenaShape } from "@game/core-src/games/mecard/sim/arena/ArenaShape"
import { FITTING } from "@game/core-src/games/mecard/ui/look/arenaRuler"
import { templateShape } from "@game/core-src/games/mecard/sim/arena/templateShape"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import * as Arenas from "../../../../fixtures/arenaShapes"
import type { FightArena } from "@game/core-src/games/mecard/sim/fight/FightType"
import { arenaGrid } from "@game/core-src/games/mecard/ui/look/arenaGrid"
import { ARENA_SHEET, ARENA_SHEET_CELLS, outsideCell, splitMesh, warpMesh } from "@game/core-src/games/mecard/ui/look/arenaWarp"
import type { WarpMesh } from "@game/core-src/games/mecard/ui/look/arenaWarp"
import { ARENA_SLANTS } from "@game/core-src/games/mecard/ui/look/arenaSlants"

/** The arenas of the catalog by their names. */
const NAMED_ARENAS = Object.entries(Arenas).filter(([, each]) => !Array.isArray(each)) as [string, FightArena][]

// --- Fixture builders ---

const point = (x: number, y: number): Vector2 => new Vector2(x, y)

const meshOf = (rows: readonly string[]): WarpMesh => warpMesh(arenaGrid(templateShape(rows)))

/** Every point of the picture a mesh shows over a point of the arena. */
function shown({ vertices, indices }: WarpMesh, at: Vector2): Vector2[] {
    const found: Vector2[] = []
    for(let start = 0; start < indices.length; start += 3){
        const [a, b, c] = [0, 1, 2].map(each => {
            const from = indices[start + each] * 4
            return vertices.slice(from, from + 4)
        })
        const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if(Math.abs(area) < 1e-9) continue
        const wb = ((at.x - a[0]) * (c[1] - a[1]) - (at.y - a[1]) * (c[0] - a[0])) / area
        const wc = ((b[0] - a[0]) * (at.y - a[1]) - (b[1] - a[1]) * (at.x - a[0])) / area
        const wa = 1 - wb - wc
        if(wa < -1e-9 || wb < -1e-9 || wc < -1e-9) continue
        found.push(point(wa * a[2] + wb * b[2] + wc * c[2], wa * a[3] + wb * b[3] + wc * c[3]))
    }
    return found
}

/** The cell of the picture shown over a point of the arena, none lying on an edge between two cells. */
function cellAt(mesh: WarpMesh, at: Vector2): Vector2 {
    const [first] = shown(mesh, at)
    return point(Math.floor(first.x), Math.floor(first.y))
}

const isSheetFloor = ({ x, y }: Vector2): boolean => ARENA_SHEET[y]?.[x] === "."

const inMiddle = ({ x, y }: Vector2): boolean => x >= 3 && x <= 5 && y >= 3 && y <= 5

const TEMPLATE = ARENA_SHEET.map(row => row.replaceAll(".", "M"))

/** A floor of 9 by 9 with a block of 3 by 3 in its middle. */
const BLOCK = meshOf([
    "MMMMMMMMM", "MMMMMMMMM", "MMMMMMMMM", "MMM###MMM", "MMM###MMM", "MMM###MMM",
    "MMMMMMMMM", "MMMMMMMMM", "MMMMMMMMM",
])

// --- Tests ---

describe("the picture drawn as an arena", () => {
    const mesh = meshOf(TEMPLATE)

    test("every point of it → the same point of the picture", () => {
        for(let x = -0.93; x < 8; x += 0.31){
            for(let y = -0.89; y < 8; y += 0.29){
                const found = shown(mesh, point(x, y))
                expect(found.length, `at ${x}, ${y}`).toBeGreaterThan(0)
                expect(found[0].x, `at ${x}, ${y}`).toBeCloseTo(x + 1, 5)
                expect(found[0].y, `at ${x}, ${y}`).toBeCloseTo(y + 1, 5)
            }
        }
    })
})

describe("a wall at the edge of the floor", () => {
    test.each([
        { side: "over the floor", at: point(1.3, -0.7), row: 0, column: null },
        { side: "under it", at: point(1.3, 9.7), row: 8, column: null },
        { side: "on its left", at: point(-0.7, 1.3), row: null, column: 0 },
        { side: "on its right", at: point(9.7, 1.3), row: null, column: 8 },
    ])("$side → a wall of that side of the frame, or of the same side further in", ({ at }) => {
        expect(isSheetFloor(cellAt(BLOCK, at))).toBe(false)
        expect(inMiddle(cellAt(BLOCK, at))).toBe(false)
    })

    test("a corner of the floor → a corner of the frame", () => {
        expect(cellAt(BLOCK, point(-0.5, -0.5))).toEqual(point(0, 0))
        expect(cellAt(BLOCK, point(9.5, -0.5))).toEqual(point(8, 0))
        expect(cellAt(BLOCK, point(9.5, 9.5))).toEqual(point(8, 8))
        expect(cellAt(BLOCK, point(-0.5, 9.5))).toEqual(point(0, 8))
    })
})

describe("deep in a wall", () => {
    test.each([
        { where: "far over the floor", at: point(4.3, -2.5), cell: point(4, 0) },
        { where: "far past its right side", at: point(11.5, 4.3), cell: point(8, 4) },
        { where: "far under it", at: point(4.3, 11.5), cell: point(4, 8) },
        { where: "far past its left side", at: point(-2.5, 4.3), cell: point(0, 4) },
    ])("$where → the deep cell of that side", ({ at, cell }) => {
        expect(cellAt(BLOCK, at)).toEqual(cell)
    })

    test("far past a corner, on the diagonal → half of the deep cell of each side", () => {
        expect(cellAt(BLOCK, point(-1.3, -1.8))).toEqual(point(4, 0))
        expect(cellAt(BLOCK, point(-1.8, -1.3))).toEqual(point(0, 4))
    })
})

describe("what stands amid a floor", () => {
    test("a block → the middle of the picture, its edges around its deep cell", () => {
        expect(cellAt(BLOCK, point(3.3, 3.3))).toEqual(point(3, 3))
        expect(cellAt(BLOCK, point(4.3, 3.3))).toEqual(point(4, 3))
        expect(cellAt(BLOCK, point(4.3, 4.3))).toEqual(point(4, 4))
        expect(cellAt(BLOCK, point(5.7, 5.7))).toEqual(point(5, 5))
    })

    test("a wall with a hollow → walls of the frame, never of the middle", () => {
        const mesh = meshOf(["MMMMMM", "MMMMMM", "MM##MM", "MM#MMM", "MMMMMM", "MMMMMM"])
        for(const at of [point(2.3, 2.3), point(3.7, 2.3), point(2.3, 3.7)]){
            expect(inMiddle(cellAt(mesh, at)), `${at}`).toBe(false)
            expect(isSheetFloor(cellAt(mesh, at)), `${at}`).toBe(false)
        }
    })

    test("a wall a meter thick → half of each of its sides", () => {
        const mesh = meshOf(["MMMMMMM", "MMMMMMM", "MM###MM", "MMMMMMM", "MMMMMMM"])
        const upper = cellAt(mesh, point(3.3, 2.2))
        const lower = cellAt(mesh, point(3.3, 2.8))
        expect(isSheetFloor(point(upper.x, upper.y - 1))).toBe(true)
        expect(isSheetFloor(point(lower.x, lower.y + 1))).toBe(true)
    })
})

describe("the floor", () => {
    test("anywhere within it → cut from the floor of the picture", () => {
        for(let x = 0.13; x < 9; x += 0.37){
            for(let y = 0.17; y < 9; y += 0.41){
                if(x > 3 && x < 6 && y > 3 && y < 6) continue
                expect(isSheetFloor(cellAt(BLOCK, point(x, y))), `${x}, ${y}`).toBe(true)
            }
        }
    })
})

describe("the slanted block of the picture drawn as an arena", () => {
    const mesh = warpMesh(arenaGrid(templateShape(ARENA_SLANTS), { diagonals: true }))

    /** The arena starts at the first floor of the block, a cell in from its corner. */
    function expectItself(x: number, y: number): void {
        const found = shown(mesh, point(x, y))
        expect(found.length, `at ${x}, ${y}`).toBeGreaterThan(0)
        expect(found[0].x, `at ${x}, ${y}`).toBeCloseTo(x + 1 + ARENA_SHEET_CELLS, 5)
        expect(found[0].y, `at ${x}, ${y}`).toBeCloseTo(y + 1, 5)
    }

    test("every halved cell → itself in the picture", () => {
        ARENA_SLANTS.forEach((written, row) => {
            for(let column = 0; column < written.length; column++){
                if(written[column] !== "/" && written[column] !== "\\") continue
                for(const [x, y] of [[0.21, 0.33], [0.67, 0.29], [0.31, 0.72], [0.79, 0.61]]){
                    expectItself(column - 1 + x, row - 1 + y)
                }
            }
        })
    })

    test.each([
        { name: "of floor, in the room", x: 1.2, y: 1.2 },
        { name: "of wall, in the room", x: 0.8, y: 0.8 },
        { name: "of floor, by the pillar", x: 2.8, y: 2.8 },
        { name: "of wall, in the pillar", x: 3.2, y: 3.2 },
    ])("a quarter a diagonal passes by, $name → itself in the picture", ({ x, y }) => {
        expectItself(x, y)
    })
})

describe("a mesh too large for one draw", () => {
    const triangles = (mesh: WarpMesh): number[][] => {
        return mesh.indices.map(index => mesh.vertices.slice(index * 4, index * 4 + 4))
    }

    test("→ pieces small enough, the same triangles in the same order", () => {
        const pieces = splitMesh(BLOCK, 100)
        expect(pieces.length).toBeGreaterThan(1)
        for(const { vertices } of pieces) expect(vertices.length / 4).toBeLessThanOrEqual(100)
        expect(pieces.flatMap(triangles)).toEqual(triangles(BLOCK))
    })

    test("a mesh small enough → itself", () => {
        expect(splitMesh(BLOCK, 65535)).toEqual([BLOCK])
    })
})

describe("a meter far around an arena", () => {
    test.each([
        { where: "over it", column: 4, row: -9, cell: point(4, 0) },
        { where: "under it", column: 4, row: 17, cell: point(4, 8) },
        { where: "on its left", column: -9, row: 4, cell: point(0, 4) },
        { where: "on its right", column: 17, row: 4, cell: point(8, 4) },
    ])("$where → the deep cell of that side", ({ column, row, cell }) => {
        expect(outsideCell(9, 9, column, row)).toEqual(cell)
    })
})

describe("a picture read by the meters", () => {
    const shape = ArenaShape.load({
        outline: { points: [[0, 0], [8, 0], [8, 8], [0, 8]] },
        holes: [{ points: [[3, 2], [3.25, 2], [3.25, 6], [3, 6]] }],
    })
    const { vertices, indices } = warpMesh(arenaGrid(shape, { fitting: FITTING }), true)

    test("a thin wall → its column cut from the picture, nothing stretched nor squashed", () => {
        for(let start = 0; start < indices.length; start += 3){
            const [a, b, c] = [0, 1, 2].map(each => {
                const from = indices[start + each] * 4
                return vertices.slice(from, from + 4)
            })
            for(const [one, other] of [[a, b], [a, c]]){
                expect(other[2] - one[2]).toBeCloseTo(other[0] - one[0], 5)
                expect(other[3] - one[3]).toBeCloseTo(other[1] - one[1], 5)
            }
        }
    })
})

describe.each(NAMED_ARENAS)("the mesh of %s", (_, { shape }) => {
    const mesh = warpMesh(arenaGrid(shape))

    test("every vertex → within the picture, drawn in triangles, few enough for one call", () => {
        for(let from = 0; from < mesh.vertices.length; from += 4){
            for(const value of mesh.vertices.slice(from + 2, from + 4)){
                expect(value).toBeGreaterThanOrEqual(-1e-6)
                expect(value).toBeLessThanOrEqual(ARENA_SHEET_CELLS + 1e-6)
            }
        }
        expect(mesh.indices.length % 3).toBe(0)
        expect(mesh.vertices.length / 4).toBeLessThan(65535)
    })

    test("all over the box of the arena → something shown", () => {
        for(let x = 0.13; x < shape.width; x += 0.83){
            for(let y = 0.17; y < shape.height; y += 0.79){
                expect(shown(mesh, point(x, y)).length, `${x}, ${y}`).toBeGreaterThan(0)
            }
        }
    })
})
