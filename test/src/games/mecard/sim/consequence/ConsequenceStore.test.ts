import { describe, expect, test } from "vitest"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { ConsequenceStore } from "@game/core-src/games/mecard/sim/consequence/ConsequenceStore"

describe("ConsequenceStore", () => {
    test("a block asked twice → measured once", () => {
        const store = new ConsequenceStore()
        store.block([STEP])
        store.block([STEP])
        expect(store.measured).toBe(1)
    })

    test("a unit of other stats → measured again", () => {
        const store = new ConsequenceStore()
        const plain = store.block([STEP])
        const agile = store.block([STEP], { move: 2 })
        expect(store.measured).toBe(2)
        expect(agile.self.move.ahead).toBeGreaterThan(plain.self.move.ahead)
    })
})
