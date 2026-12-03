import { describe, expect, test } from "vitest"
import type { DecorStyle } from "@game/core-src/games/mecard/ui/look/arenaStyles"
import { seedOf, sowDecor } from "@game/core-src/games/mecard/ui/battle/scene/reliefDecor"
import type { ZoneTest } from "@game/core-src/games/mecard/ui/battle/scene/reliefDecor"

// --- Fixture builders ---

const BARREL: DecorStyle = { image: "barrel", density: 0.5, pose: "stand", margin: 0.3, sizes: [0.8, 1.2] }

const BOX = { left: 0, top: 0, right: 12, bottom: 12 }

/** The left half of the box. */
const LEFT_HALF: ZoneTest = ({ x }, radius) => x + radius <= 6 && x - radius >= 0

// --- Tests ---

describe("sowDecor", () => {
    test("a zone → every decoration in it, its margin from the edge, of a size in its range", () => {
        const sown = sowDecor([BARREL], BOX, LEFT_HALF, seedOf("navire"))
        expect(sown.length).toBeGreaterThan(0)
        for(const { at, size } of sown){
            expect(at.x).toBeLessThanOrEqual(6 - BARREL.margin)
            expect(size).toBeGreaterThanOrEqual(0.8)
            expect(size).toBeLessThanOrEqual(1.2)
        }
    })

    test("the same seed → the same decorations, another → others", () => {
        const sown = (seed: string) => sowDecor([BARREL], BOX, LEFT_HALF, seedOf(seed))
        expect(sown("navire")).toEqual(sown("navire"))
        expect(sown("navire")).not.toEqual(sown("quai"))
    })
})
