import { describe, expect, test } from "vitest"
import { measureBlock } from "@game/core-src/games/mecard/sim/analysis/CardSheet"
import { CardSheetStore } from "@game/core-src/games/mecard/sim/analysis/CardSheetStore"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { AIM } from "@game/core-src/games/mecard/sim/card/subs/movement/Aim"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { TURNS } from "@game/core-src/games/mecard/sim/card/subs/movement/TurnCard"

describe("measureBlock", () => {
    test("a blow → foes touched ahead", () => {
        const sheet = measureBlock([SLASH])
        expect(sheet.foe.some(effect => effect.damage > 0 && effect.place.ahead > 0)).toBe(true)
    })

    test("a step → a move ahead", () => {
        expect(measureBlock([STEP]).self.move.ahead).toBeGreaterThan(0)
    })

    test("a card that aims → turns toward the foe", () => {
        expect(measureBlock([AIM]).turnsToward).toBe("foe")
    })

    test("a turn → faces its direction in the arena", () => {
        const { self } = measureBlock([TURNS[0]])
        expect(self.absolute).toBe(true)
        expect(new Vector2(self.facing.across, self.facing.ahead)).toEqual(TURNS[0].direction)
    })
})

describe("CardSheetStore", () => {
    test("a block asked twice → measured once", () => {
        const store = new CardSheetStore()
        store.of([STEP])
        store.of([STEP])
        expect(store.measured).toBe(1)
    })

    test("a unit of other stats → measured again", () => {
        const store = new CardSheetStore()
        const plain = store.of([STEP])
        const agile = store.of([STEP], { move: 2 })
        expect(store.measured).toBe(2)
        expect(agile.self.move.ahead).toBeGreaterThan(plain.self.move.ahead)
    })
})
