import { describe, expect, test } from "vitest"
import { areaOf, zonePieces } from "@game/core-src/games/mecard/ui/battle/scene/zoneBands"

// --- Fixture builders ---

const square = (left: number, top: number, side: number) => [
    { x: left, y: top }, { x: left + side, y: top },
    { x: left + side, y: top + side }, { x: left, y: top + side },
]

/** A triangle with slanted sides, across several meters. */
const SLANTED = [{ x: 0.2, y: 0.3 }, { x: 4.7, y: 1.1 }, { x: 2.1, y: 3.8 }]

const total = (loops: Parameters<typeof zonePieces>[0]): number => {
    return zonePieces(loops).reduce((sum, piece) => sum + areaOf(piece.points), 0)
}

// --- Tests ---

describe("zonePieces", () => {
    test("a slanted shape → pieces of its area", () => {
        expect(total([SLANTED])).toBeCloseTo(areaOf(SLANTED))
    })

    test("a line within another → left out of the zone", () => {
        expect(total([square(0, 0, 4), square(1, 1, 2)])).toBeCloseTo(12)
    })

    test("a shape across meters → each piece within the meter it is named by", () => {
        for(const { column, row, points } of zonePieces([SLANTED])){
            for(const { x, y } of points){
                expect(x >= column - 1e-6 && x <= column + 1 + 1e-6).toBe(true)
                expect(y >= row - 1e-6 && y <= row + 1 + 1e-6).toBe(true)
            }
        }
    })
})
