import { describe, expect, test } from "vitest"
import { Atmosphere } from "@game/core-src/games/botw/sim/sky/Atmosphere"

const air = new Atmosphere()

const HIGH = 1.1
const GRAZING = 0.02

describe("Atmosphere", () => {
    test("a high sun → a blue zenith", () => {
        const [r, g, b] = air.radiance(Math.PI / 2, 0, HIGH)
        expect(b).toBeGreaterThan(g)
        expect(g).toBeGreaterThan(r)
    })

    test("a grazing sun → a horizon redder than blue on its side", () => {
        const [r, , b] = air.radiance(0.02, 0, GRAZING)
        expect(r).toBeGreaterThan(b)
    })

    test("a sun well under the horizon → a sky nearly black", () => {
        const [r, g, b] = air.radiance(0.8, 1, -0.5)
        expect(r + g + b).toBeLessThan(0.002)
    })

    test("a sun going down → its disc dimmer and redder", () => {
        const high = air.transmittance(HIGH)
        const low = air.transmittance(GRAZING)
        expect(low[0]).toBeLessThan(high[0])
        expect(low[2] / low[0]).toBeLessThan(high[2] / high[0])
    })
})
