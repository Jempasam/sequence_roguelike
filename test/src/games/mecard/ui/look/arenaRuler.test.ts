import { describe, expect, test } from "vitest"
import { Ruler } from "@game/core-src/games/mecard/ui/look/arenaRuler"

// --- Tests ---

describe("the lines of the sides", () => {
    const ruler = new Ruler([0, 5, 5.25, 8], [], 0.4)

    test.each([
        { at: 0, place: 0 },
        { at: 5, place: 5 },
        { at: 5.25, place: 6 },
        { at: 8, place: 9 },
    ])("a side at $at → the line $place of the grid", ({ at, place }) => {
        expect(ruler.toGrid(at)).toBeCloseTo(place, 5)
        expect(ruler.toMeters(place)).toBeCloseTo(at, 5)
    })

    test("a gap between two sides → cut into equal parts of about a meter", () => {
        expect(ruler.toMeters(7)).toBeCloseTo(5.25 + 2.75 / 3, 5)
    })

    test("past the ends → a meter a place", () => {
        expect(ruler.toMeters(-2)).toBeCloseTo(-2, 5)
        expect(ruler.toMeters(11)).toBeCloseTo(10, 5)
    })
})

describe("a line only asked for", () => {
    test("with room around it → a line of the grid", () => {
        const ruler = new Ruler([0, 4], [2.6], 0.4)
        expect(ruler.toGrid(2.6)).toBeCloseTo(3, 5)
        expect(ruler.toGrid(4)).toBeCloseTo(4, 5)
    })

    test("too close to another → dropped", () => {
        const ruler = new Ruler([0, 4], [4.2], 0.4)
        expect(ruler.toGrid(4.2)).toBeCloseTo(4.2, 5)
    })
})

describe("no line at all", () => {
    test("→ the meters themselves", () => {
        const ruler = new Ruler([], [], 0.4)
        expect(ruler.toGrid(2.5)).toBe(2.5)
        expect(ruler.toMeters(-1.5)).toBe(-1.5)
    })
})
