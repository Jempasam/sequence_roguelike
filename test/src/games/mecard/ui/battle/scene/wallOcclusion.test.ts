import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import {
    FOOT_HEIGHT, FOOT_SHADE, mitred, sidePieces,
} from "@game/core-src/games/mecard/ui/battle/scene/wallOcclusion"

describe("sidePieces", () => {
    test("a tall wall → joined pieces from its top to the ground, cut at every meter and at its foot", () => {
        const pieces = sidePieces(0, 1.3)
        expect(pieces[0].upper).toBeCloseTo(1.3)
        expect(pieces.at(-1)!.lower).toBe(0)
        for(let index = 1; index < pieces.length; index++){
            expect(pieces[index].upper).toBe(pieces[index - 1].lower)
        }
        expect(pieces.map(piece => piece.row)).toEqual([0, 0, 1])
        expect(pieces.at(-1)!.upper).toBeCloseTo(0.3)
    })

    test("a wall → only its foot darkens, down to the ground", () => {
        const pieces = sidePieces(-0.7, 0)
        expect(pieces).toHaveLength(2)
        const [face, foot] = pieces
        expect([face.upperShade, face.lowerShade]).toEqual([1, 1])
        expect(foot.upper - foot.lower).toBeCloseTo(FOOT_HEIGHT)
        expect(foot.upperShade).toBe(1)
        expect(foot.lowerShade).toBeCloseTo(FOOT_SHADE)
    })

    test("a low wall → its foot half of it", () => {
        const foot = sidePieces(0, 0.3).at(-1)!
        expect(foot.upper - foot.lower).toBeCloseTo(0.15)
    })

    test("no height → no piece", () => {
        expect(sidePieces(0, 0)).toEqual([])
    })
})

describe("mitred", () => {
    const SQUARE = [new Vector2(0, 0), new Vector2(4, 0), new Vector2(4, 4), new Vector2(0, 4)]
    const OUTWARD = [Vector2.UP, Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT]
    const points = (loop: readonly Vector2[]): number[][] => loop.map(({ x, y }) => [x, y])

    test("a square moved outward → its corners pushed out along their diagonals", () => {
        expect(points(mitred(SQUARE, OUTWARD, 1))).toEqual([[-1, -1], [5, -1], [5, 5], [-1, 5]])
    })

    test("a square moved inward → its corners pulled in", () => {
        const inward = OUTWARD.map(way => way.times(-1))
        expect(points(mitred(SQUARE, inward, 1))).toEqual([[1, 1], [3, 1], [3, 3], [1, 3]])
    })

    test("a very sharp corner → reaching two widths at most", () => {
        const loop = [new Vector2(0, 0), new Vector2(10, 0), new Vector2(10, 0.5)]
        const away = loop.map((from, index) => {
            const to = loop[(index + 1) % loop.length]
            return to.minus(from).normalized!.right.times(-1)
        })
        const reaches = mitred(loop, away, 1).map((corner, index) => corner.minus(loop[index]).length)
        for(const reach of reaches) expect(reach).toBeLessThanOrEqual(2 + 1e-9)
    })
})
