import { describe, expect, test } from "vitest"
import { ArenaProjection } from "@game/core-src/games/mecard/ui/battle/scene/arenaProjection"

// --- Fixture builders ---

const ROOM = { left: 10, top: 20, right: 310, bottom: 220 }

// --- Tests ---

describe("ArenaProjection", () => {
    test("seen straight down → every point stays where it is", () => {
        expect(ArenaProjection.flat(ROOM).toScreen(40, 60)).toEqual({ x: 40, y: 60 })
    })

    test.each([[10, 20], [160, 120], [290, 215]])("the ground at %d, %d shown then read back → the same", (x, y) => {
        const projection = ArenaProjection.tilted(ROOM)
        const shown = projection.toScreen(x, y)
        const back = projection.toGround(shown.x, shown.y)
        expect(back.x).toBeCloseTo(x)
        expect(back.y).toBeCloseTo(y)
    })

    test("tilted → the near ground wider than the far, what stands higher on the screen", () => {
        const projection = ArenaProjection.tilted(ROOM)
        expect(projection.scaleAt(220)).toBeGreaterThan(1)
        expect(projection.scaleAt(20)).toBeLessThan(1)
        expect(projection.toScreen(160, 120, 30).y).toBeLessThan(120)
    })
})
