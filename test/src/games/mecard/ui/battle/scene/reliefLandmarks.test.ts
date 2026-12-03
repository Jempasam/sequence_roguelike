import { describe, expect, test } from "vitest"
import { ArenaShape } from "@game/core-src/games/mecard/sim/arena/ArenaShape"
import type { LandmarkStyle, ReliefStyle, ZoneStyle } from "@game/core-src/games/mecard/ui/look/arenaStyles"
import { landmarksOf } from "@game/core-src/games/mecard/ui/battle/scene/reliefLandmarks"
import { decorOf } from "@game/core-src/games/mecard/ui/battle/scene/reliefScenery"

// --- Fixture builders ---

const HUT: LandmarkStyle = { image: "hut", foot: null, radius: 1.5, most: 1 }
const MAST: LandmarkStyle = { image: "mast", foot: null, radius: 0.35, most: 2 }

function zone(height: number, landmarks: readonly LandmarkStyle[] = []): ZoneStyle {
    return { top: "top", side: "side", rim: null, height, decors: [], landmarks }
}

function style(outside: ZoneStyle, hole: ZoneStyle = zone(0.5)): ReliefStyle {
    return { kind: "relief", floor: zone(0), outside, hole }
}

/** A square of 9 meters with round holes of some radii in a row. */
function square(...radii: number[]): ArenaShape {
    return ArenaShape.load({
        outline: { points: [[0, 0], [9, 0], [9, 9], [0, 9]] },
        holes: radii.map((radius, index) => ({ circle: [2 + 2.5 * index, 4.5, radius] })),
    })
}

// --- Tests ---

describe("landmarksOf", () => {
    test("landmarks around → two at most, off the floor, none south of it", () => {
        const many = { ...HUT, most: 9 }
        const placed = landmarksOf(square(), style(zone(-0.3, [many])), "marais")
        expect(placed).toHaveLength(2)
        for(const { at, height } of placed){
            expect(at.x < -HUT.radius || at.x > 9 + HUT.radius || at.y < -HUT.radius).toBe(true)
            expect(at.y).toBeLessThan(9 / 2)
            expect(height).toBe(-0.3)
        }
    })

    test("a style of one at most → placed once", () => {
        expect(landmarksOf(square(), style(zone(-0.3, [HUT])), "marais")).toHaveLength(1)
    })

    test("a style of one at most, both around and in holes → placed in a hole only", () => {
        const look = style(zone(-0.3, [HUT]), zone(0.5, [HUT]))
        const placed = landmarksOf(square(1.6), look, "enfer")
        expect(placed.map(each => each.height)).toEqual([0.5])
    })

    test("the same shape and key → the same landmarks", () => {
        const look = style(zone(-0.3, [HUT, { ...HUT, image: "boat" }]))
        expect(landmarksOf(square(), look, "marais")).toEqual(landmarksOf(square(), look, "marais"))
    })

    test("holes too small → no landmark in them", () => {
        const look = style(zone(-0.3), zone(0.5, [HUT]))
        expect(landmarksOf(square(0.4, 0.5), look, "marais")).toEqual([])
    })

    test("more holes fitting than a style allows → the largest ones served", () => {
        const look = style(zone(-0.3), zone(0.5, [MAST]))
        const placed = landmarksOf(square(0.4, 0.8, 0.6), look, "navire")
        expect(placed.map(each => Math.round(each.at.x * 10) / 10)).toEqual([4.5, 7])
    })
})

describe("decorOf", () => {
    test("a landmark standing → no decoration sown on its ground", () => {
        const barrel = { image: "barrel", density: 1, pose: "stand", margin: 0.3, sizes: [1, 1] } as const
        const look = style({ ...zone(-0.3, [HUT]), decors: [barrel] })
        const [hut] = landmarksOf(square(), look, "marais")
        const sown = decorOf(square(), look, "marais")
        expect(sown.length).toBeGreaterThan(0)
        for(const { decor } of sown){
            const gap = Math.hypot(decor.at.x - hut.at.x, decor.at.y - hut.at.y)
            expect(gap).toBeGreaterThanOrEqual(HUT.radius)
        }
    })
})
