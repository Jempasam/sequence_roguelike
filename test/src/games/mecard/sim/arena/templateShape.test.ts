import { describe, expect, test } from "vitest"
import { templateShape } from "@game/core-src/games/mecard/sim/arena/templateShape"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"

// --- Tests ---

describe("a template refused", () => {
    test.each([
        { what: "rows of two lengths", rows: ["MM", "M"], told: "Row 2" },
        { what: "an unknown cell", rows: ["M.M"], told: "\".\"" },
        { what: "no floor", rows: ["##"], told: "no floor" },
        { what: "a floor in two pieces", rows: ["M#M"], told: "one piece" },
        { what: "a floor touching itself at a corner", rows: ["MMM", "M#M", "MM#"], told: "corner" },
        { what: "a diagonal with floor on neither side", rows: ["/#", "#M"], told: "cannot be told" },
        { what: "a diagonal with floor on both sides", rows: ["M/M"], told: "cannot be told" },
        { what: "a round with floor over and under", rows: ["M", "(", "M"], told: "cannot be told" },
    ])("$what → told why", ({ rows, told }) => {
        expect(() => templateShape(rows)).toThrow(told)
    })
})

describe("a template of whole cells", () => {
    test("a floor within a margin → the box of the floor, its straight sides made one", () => {
        const shape = templateShape(["#####", "##MM#", "##MM#", "#####"])
        expect([shape.width, shape.height]).toEqual([2, 2])
        expect(shape.loops).toHaveLength(1)
        expect(shape.loops[0]).toHaveLength(4)
    })

    test("walls inside the floor → a hole", () => {
        const shape = templateShape(["MMMM", "M##M", "MMMM"])
        expect(shape.loops).toHaveLength(2)
        expect(shape.floorAt(new Vector2(2, 1.5))).toBe(false)
        expect(shape.floorAt(new Vector2(0.5, 1.5))).toBe(true)
    })

    test("a round pillar → counted from the box of the floor", () => {
        const shape = templateShape(["#####", "#MMM#", "#MMM#", "#MMM#"], [{ center: new Vector2(1.5, 1.5), radius: 1 }])
        expect(shape.floorAt(new Vector2(1.5, 1.5))).toBe(false)
        expect(shape.floorAt(new Vector2(0.2, 0.2))).toBe(true)
    })
})

describe("a cell cut along a diagonal", () => {
    const shape = templateShape(["/MM\\", "MMMM", "\\MM/"])

    test.each([
        { corner: "top left", out: [0.2, 0.2], in: [0.8, 0.8] },
        { corner: "top right", out: [3.8, 0.2], in: [3.2, 0.8] },
        { corner: "bottom left", out: [0.2, 2.8], in: [0.8, 2.2] },
        { corner: "bottom right", out: [3.8, 2.8], in: [3.2, 2.2] },
    ])("the $corner corner → half floor", ({ out, in: within }) => {
        expect(shape.floorAt(new Vector2(out[0], out[1]))).toBe(false)
        expect(shape.floorAt(new Vector2(within[0], within[1]))).toBe(true)
    })

    test("the corner cut → one straight side", () => {
        expect(shape.loops[0]).toHaveLength(8)
    })
})

describe("a cell rounding a corner", () => {
    const shape = templateShape(["(MM)", "MMMM", "(MM)"])

    test.each([
        { corner: "top left", x: 0.15, y: 0.15 },
        { corner: "top right", x: 3.85, y: 0.15 },
        { corner: "bottom left", x: 0.15, y: 2.85 },
        { corner: "bottom right", x: 3.85, y: 2.85 },
    ])("the $corner corner → floor within the quarter disc only", ({ x, y }) => {
        expect(shape.floorAt(new Vector2(x, y))).toBe(false)
        expect(shape.floorAt(new Vector2(x < 2 ? 0.5 : 3.5, y < 1.5 ? 0.5 : 2.5))).toBe(true)
    })

    test("a rounded corner → cut into many sides", () => {
        expect(shape.loops[0].length).toBeGreaterThan(20)
    })
})
