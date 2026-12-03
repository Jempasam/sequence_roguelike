import { describe, expect, test } from "vitest"
import { Atmosphere } from "@game/core-src/games/botw/sim/sky/Atmosphere"
import { SKY_ELEVATIONS, SkyMap } from "@game/core-src/games/botw/sim/sky/SkyMap"

const air = new Atmosphere()
const DEGREE = Math.PI / 180

describe("SkyMap", () => {
    test("the first advance → the whole map painted at once", () => {
        const map = new SkyMap(air)
        expect(map.advance(0.5, 1)).toBe(true)
        expect(map.pixels.data[map.pixels.data.length - 1]).toBe(255)
    })

    test("a sun that stays → nothing painted again", () => {
        const map = new SkyMap(air)
        map.complete(0.5)
        expect(map.advance(0.5, SKY_ELEVATIONS)).toBe(false)
    })

    test("a sun moved a little, painted a few rows at a time → shown once whole, as painted at once", () => {
        const map = new SkyMap(air)
        map.complete(0.1)
        const moved = 0.1 + 2 * DEGREE
        expect(map.advance(moved, SKY_ELEVATIONS / 2)).toBe(false)
        expect(map.advance(moved, SKY_ELEVATIONS / 2)).toBe(true)
        const whole = new SkyMap(air)
        whole.complete(moved)
        expect(map.pixels.data).toEqual(whole.pixels.data)
    })
})
