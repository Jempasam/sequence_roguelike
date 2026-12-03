import { describe, expect, test } from "vitest"
import { ArenaShape } from "@game/core-src/games/mecard/sim/arena/ArenaShape"
import type { SavedLoop } from "@game/core-src/games/mecard/sim/arena/ArenaShape"
import { templateShape } from "@game/core-src/games/mecard/sim/arena/templateShape"
import * as Areas from "@game/core-src/games/mecard/sim/battle/area/Areas"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import * as Arenas from "../../../../fixtures/arenaShapes"
import type { FightArena } from "@game/core-src/games/mecard/sim/fight/FightType"
import { arenaGrid } from "@game/core-src/games/mecard/ui/look/arenaGrid"
import type { ArenaGrid } from "@game/core-src/games/mecard/ui/look/arenaGrid"
import { FITTING } from "@game/core-src/games/mecard/ui/look/arenaRuler"

/** The arenas of the catalog by their names. */
const NAMED_ARENAS = Object.entries(Arenas).filter(([, each]) => !Array.isArray(each)) as [string, FightArena][]

// --- Fixture builders ---

const point = (x: number, y: number): Vector2 => new Vector2(x, y)

function loaded(outline: SavedLoop, holes: SavedLoop[] = []): ArenaShape {
    return ArenaShape.load({ outline, holes })
}

const polygon = (...points: number[][]): SavedLoop => ({ points })

function expectAt(found: Vector2, x: number, y: number): void {
    expect(found.x).toBeCloseTo(x, 5)
    expect(found.y).toBeCloseTo(y, 5)
}

function eachCell(grid: ArenaGrid, add: (column: number, row: number) => void): void {
    for(let row = grid.top; row < grid.top + grid.rows; row++){
        for(let column = grid.left; column < grid.left + grid.columns; column++) add(column, row)
    }
}

/** How far a point lies from the closest side of a shape. */
function gapToShape(shape: ArenaShape, at: Vector2): number {
    return Math.min(...shape.loops.flatMap(loop => loop.map((from, index) => {
        return Areas.distanceToSegment(at, from, loop[(index + 1) % loop.length])
    })))
}

/** The lines the grid draws between its floor and its wall. */
function edgesOfFloor(grid: ArenaGrid): Vector2[][] {
    const edges: Vector2[][] = []
    eachCell(grid, (column, row) => {
        if(grid.floor(column, row) !== grid.floor(column, row - 1)) edges.push(grid.side(column, row, false))
        if(grid.floor(column, row) !== grid.floor(column - 1, row)) edges.push(grid.side(column, row, true))
    })
    return edges
}

/** The smallest area of a cell of the grid: negative when one is turned over. */
function leastArea(grid: ArenaGrid): number {
    let least = Infinity
    eachCell(grid, (column, row) => {
        const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => grid.point(column + x, row + y))
        const twice = corners.reduce((sum, from, index) => {
            const to = corners[(index + 1) % 4]
            return sum + from.x * to.y - to.x * from.y
        }, 0)
        least = Math.min(least, twice / 2)
    })
    return least
}

const SQUARE = templateShape(["MMMMMM", "MMMMMM", "MM##MM", "MM##MM", "MMMMMM", "MMMMMM"])

const DIAMOND = polygon([6, 0], [12, 6], [6, 12], [0, 6])

// --- Tests ---

describe("walls along the meters", () => {
    test("a straight arena → every point of the grid where it starts", () => {
        const grid = arenaGrid(SQUARE)
        eachCell(grid, (column, row) => expectAt(grid.point(column, row), column, row))
    })

    test("a straight arena → its floor cells those of the arena", () => {
        const grid = arenaGrid(SQUARE)
        expect(grid.floor(0, 0)).toBe(true)
        expect(grid.floor(2, 2)).toBe(false)
        expect(grid.floor(6, 0)).toBe(false)
        expect(grid.loopAt(2, 2)).toBe(1)
        expect(grid.loopAt(-1, 0)).toBe(0)
    })

    test("a cut corner → a grid still square there, its point amid the cut", () => {
        const grid = arenaGrid(templateShape(["/MMMMM", "MMMMMM", "MMMMMM", "MMMMMM"]))
        expect(grid.corners[0]).toHaveLength(4)
        expectAt(grid.point(0, 0), 0.5, 0.5)
        expectAt(grid.point(1, 0), 1, 0)
        expectAt(grid.point(0, 1), 0, 1)
        expectAt(grid.point(0, 3), 0, 3)
    })
})

describe("slanted and round loops", () => {
    test("a circle → a square of the grid, as wide as high", () => {
        const grid = arenaGrid(loaded({ circle: [8, 8, 8] }))
        const [a, b, c, d] = grid.corners[0]
        expect(grid.corners[0]).toHaveLength(4)
        const across = Math.max(a.x, b.x, c.x, d.x) - Math.min(a.x, b.x, c.x, d.x)
        const down = Math.max(a.y, b.y, c.y, d.y) - Math.min(a.y, b.y, c.y, d.y)
        expect(across).toBe(down)
        expect(across).toBeGreaterThanOrEqual(12)
        expect(across).toBeLessThanOrEqual(16)
    })

    test("a diamond → a square of the grid, its sides each a straight line of it", () => {
        const grid = arenaGrid(loaded(DIAMOND))
        expect(grid.corners[0]).toHaveLength(4)
        expect(leastArea(grid)).toBeGreaterThan(0)
    })

    test("a hole in a loop the grid turns → placed, no cell turned over", () => {
        const grid = arenaGrid(loaded(DIAMOND, [polygon([6, 4.5], [7.5, 6], [6, 7.5], [4.5, 6])]))
        expect(grid.corners).toHaveLength(2)
        expect(leastArea(grid)).toBeGreaterThan(0)
    })

    test("a sharp point → walked around, a cell wide in the grid", () => {
        const shape = loaded(polygon([0, 0], [6, 0], [12, 3], [6, 6], [0, 6]))
        const grid = arenaGrid(shape)
        for(const edge of edgesOfFloor(grid)){
            for(const at of edge) expect(gapToShape(shape, at)).toBeLessThan(1e-6)
        }
    })

    test("a symmetric arena with two cut corners → a symmetric grid", () => {
        const grid = arenaGrid(templateShape(["/MMMM\\", "MMMMMM", "MMMMMM"]))
        for(let row = 0; row <= 3; row++){
            for(let column = 0; column <= 6; column++){
                const [one, other] = [grid.point(column, row), grid.point(6 - column, row)]
                expect(one.x + other.x).toBeCloseTo(6, 4)
                expect(one.y).toBeCloseTo(other.y, 5)
            }
        }
    })
})

describe("what is thinner than a meter", () => {
    test("a wall of a quarter of a meter → a row of cells of wall, as thin as it", () => {
        const wall = polygon([2, 2], [4.25, 2], [4.25, 5], [4, 5], [4, 2.25], [2, 2.25])
        const shape = loaded(polygon([0, 0], [7, 0], [7, 7], [0, 7]), [wall])
        const grid = arenaGrid(shape)
        const cells: Vector2[] = []
        eachCell(grid, (column, row) => {
            if(grid.loopAt(column, row) === 1) cells.push(point(column, row))
        })
        expect(cells.length).toBeGreaterThanOrEqual(4)
        for(const edge of edgesOfFloor(grid)){
            for(const at of edge) expect(gapToShape(shape, at)).toBeLessThan(1e-6)
        }
    })

    test("a passage of half a meter between two walls → a row of floor between them", () => {
        const shape = loaded(polygon([0, 0], [8, 0], [8, 8], [0, 8]), [
            polygon([2, 3], [6, 3], [6, 3.5], [2, 3.5]),
            polygon([2, 4], [6, 4], [6, 4.5], [2, 4.5]),
        ])
        const grid = arenaGrid(shape)
        const rows = grid.corners.slice(1).map(corners => corners.map(corner => corner.y))
        expect(Math.min(...rows[1]) - Math.max(...rows[0])).toBeGreaterThanOrEqual(1)
    })
})

describe("a fitted grid", () => {
    const bent = (grid: ArenaGrid): number => {
        let most = 0
        eachCell(grid, (column, row) => {
            most = Math.max(most, grid.point(column, row).distance(grid.start(column, row)))
        })
        return most
    }

    test("a thin wall → a column as thin as it all along, no point bent", () => {
        const shape = loaded(polygon([0, 0], [8, 0], [8, 8], [0, 8]), [
            polygon([3, 2], [3.25, 2], [3.25, 6], [3, 6]),
        ])
        const grid = arenaGrid(shape, { fitting: FITTING })
        expect(grid.width(3)).toBeCloseTo(0.25, 5)
        expect(bent(grid)).toBeLessThan(1e-6)
    })

    test("a stair of half meters → each step on a line, no point bent", () => {
        const shape = loaded(polygon(
            [0, 0], [4, 0], [4, 0.5], [4.5, 0.5], [4.5, 1], [5, 1], [5, 4], [0, 4],
        ))
        const grid = arenaGrid(shape, { fitting: FITTING })
        expect(bent(grid)).toBeLessThan(1e-6)
        for(const edge of edgesOfFloor(grid)){
            for(const at of edge) expect(gapToShape(shape, at), `${at}`).toBeLessThan(1e-6)
        }
    })

    describe.each(NAMED_ARENAS)("%s", (_, { shape }) => {
        const grid = arenaGrid(shape, { fitting: FITTING })

        test("fitted → its floor along the shape", () => {
            for(const edge of edgesOfFloor(grid)){
                for(const at of edge) expect(gapToShape(shape, at), `${at}`).toBeLessThan(1e-6)
            }
        })

        test("fitted → no floor cell much longer than a meter", () => {
            eachCell(grid, (column, row) => {
                if(!grid.floor(column, row)) return
                const around = [[0, 0], [1, 0], [1, 1], [0, 1]]
                const corners = around.map(([x, y]) => grid.point(column + x, row + y))
                corners.forEach((from, index) => {
                    expect(from.distance(corners[(index + 1) % 4]), `${column}, ${row}`).toBeLessThan(1.45)
                })
            })
        })
    })
})

describe("cells halved by diagonals", () => {
    const bent = (grid: ArenaGrid): number => {
        let most = 0
        eachCell(grid, (column, row) => {
            most = Math.max(most, grid.point(column, row).distance(grid.start(column, row)))
        })
        return most
    }

    const halved = (grid: ArenaGrid): Vector2[] => {
        const cells: Vector2[] = []
        eachCell(grid, (column, row) => {
            if(grid.half(column, row)) cells.push(point(column, row))
        })
        return cells
    }

    test("a cut corner → a halved cell, its wall toward the corner, no point bent", () => {
        const grid = arenaGrid(templateShape(["/MMMMM", "MMMMMM", "MMMMMM"]), { diagonals: true })
        expect(grid.half(0, 0)).toEqual([0, 0])
        expectAt(grid.point(1, 0), 1, 0)
        expectAt(grid.point(0, 1), 0, 1)
        expect(bent(grid)).toBeLessThan(1e-6)
    })

    test("a diamond → six halved cells along each side", () => {
        const grid = arenaGrid(loaded(DIAMOND), { diagonals: true })
        expect(halved(grid)).toHaveLength(24)
    })

    test.each([
        { name: "a diamond", shape: loaded(DIAMOND) },
        {
            name: "a diamond pillar in a square room",
            shape: loaded(polygon([0, 0], [12, 0], [12, 12], [0, 12]), [
                polygon([6, 3], [9, 6], [6, 9], [3, 6]),
            ]),
        },
        {
            name: "a side in saw teeth",
            shape: loaded(polygon(
                [0, 2], [2, 0], [4, 2], [6, 0], [8, 2], [10, 0], [12, 2], [12, 9], [0, 9],
            )),
        },
    ])("$name → no point of the grid bent", ({ shape }) => {
        expect(bent(arenaGrid(shape, { diagonals: true }))).toBeLessThan(1e-6)
    })

    test("a circle → its corners cut, each diagonal along it", () => {
        const shape = loaded({ circle: [8, 8, 8] })
        const grid = arenaGrid(shape, { diagonals: true })
        expect(halved(grid).length).toBeGreaterThan(0)
        for(const { x, y } of halved(grid)){
            for(const at of grid.slant(x, y)) expect(gapToShape(shape, at), `${at}`).toBeLessThan(1e-6)
        }
    })

    test("a straight arena → no cell halved", () => {
        expect(halved(arenaGrid(SQUARE, { diagonals: true }))).toHaveLength(0)
    })

    test("diagonals not asked for → no cell halved", () => {
        expect(halved(arenaGrid(loaded(DIAMOND)))).toHaveLength(0)
    })
})

describe("a rhombus amid the floor, not at 45 degrees", () => {
    const shape = loaded(polygon([0, 0], [12, 0], [12, 12], [0, 12]), [
        polygon([6, 3], [8, 6], [6, 9], [4, 6]),
    ])

    test("→ taken at 45 degrees by the grid, halved cells all along its four sides", () => {
        const grid = arenaGrid(shape, { fitting: FITTING, diagonals: true })
        const halved: Vector2[] = []
        eachCell(grid, (column, row) => {
            if(grid.half(column, row) && grid.loopAt(column, row) === 1) halved.push(point(column, row))
        })
        expect(halved).toHaveLength(12)
        for(const { x, y } of halved){
            for(const at of grid.slant(x, y)) expect(gapToShape(shape, at), `${at}`).toBeLessThan(1e-6)
        }
    })
})

describe("lines added to a symmetric arena", () => {
    const { shape } = Arenas.STAR_ARENA
    const grid = arenaGrid(shape, { fitting: FITTING, diagonals: true })
    const within: Vector2[] = []
    eachCell(grid, (column, row) => {
        const at = grid.point(column, row)
        if(at.x > 0.1 && at.y > 0.1 && at.x < shape.width - 0.1 && at.y < shape.height - 0.1) within.push(at)
    })

    test.each([
        { way: "left to right", mirrored: (at: Vector2) => point(shape.width - at.x, at.y) },
        { way: "top to bottom", mirrored: (at: Vector2) => point(at.x, shape.height - at.y) },
    ])("mirrored $way → every point of the grid on another one", ({ mirrored }) => {
        for(const at of within){
            const image = mirrored(at)
            const gap = Math.min(...within.map(other => other.distance(image)))
            expect(gap, `${at}`).toBeLessThan(0.05)
        }
    })
})

describe("lines added to a grid of meters", () => {
    const longest = (grid: ArenaGrid): number => {
        let most = 0
        eachCell(grid, (column, row) => {
            if(!grid.floor(column, row)) return
            const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => grid.point(column + x, row + y))
            corners.forEach((from, index) => most = Math.max(most, from.distance(corners[(index + 1) % 4])))
        })
        return most
    }

    test("an arena whose cells stretch → its longest floor cell shorter", () => {
        const { shape } = Arenas.STAR_ARENA
        expect(longest(arenaGrid(shape, { lines: true }))).toBeLessThan(longest(arenaGrid(shape)))
    })

    test("a straight arena → none added", () => {
        const grid = arenaGrid(SQUARE, { lines: true })
        eachCell(grid, (column, row) => expectAt(grid.point(column, row), column, row))
    })
})

describe.each(NAMED_ARENAS)("the grid of %s", (_, { shape }) => {
    const grid = arenaGrid(shape)

    test("a side between floor and wall → on the shape of the arena", () => {
        for(const edge of edgesOfFloor(grid)){
            for(const at of edge) expect(gapToShape(shape, at), `${at}`).toBeLessThan(1e-6)
        }
    })

    test("its cells → none turned over by more than a sliver", () => {
        expect(leastArea(grid)).toBeGreaterThan(-0.1)
    })
})
