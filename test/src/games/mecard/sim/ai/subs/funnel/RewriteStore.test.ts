import { describe, expect, test } from "vitest"
import { sequences } from "@game/core-src/games/mecard/sim/ai/subs/funnel/candidates"
import { chainIsValid, rewrites } from "@game/core-src/games/mecard/sim/ai/subs/funnel/chainIsValid"
import { RewriteStore } from "@game/core-src/games/mecard/sim/ai/subs/funnel/RewriteStore"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { INSTINCT } from "@game/core-src/games/mecard/sim/card/subs/composite/RewriteCards"
import { REPEAT_2 } from "@game/core-src/games/mecard/sim/card/subs/modifier/RepeatCard"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { FIRE } from "@game/core-src/games/mecard/sim/card/subs/spell/ElementCard"
import { SPELL } from "@game/core-src/games/mecard/sim/card/subs/spell/SpellCard"

describe("RewriteStore", () => {
    test("a row asked again → the very cards found the first time", () => {
        const store = new RewriteStore()
        const first = store.of([REPEAT_2, SLASH], [])
        expect(first).not.toBeNull()
        expect(store.of([REPEAT_2, SLASH], [])).toBe(first)
        expect(store.size).toBe(1)
    })

    test("a row left with a preparation → none, kept as such", () => {
        const store = new RewriteStore()
        expect(store.of([REPEAT_2], [])).toBeNull()
        expect(store.of([REPEAT_2], [])).toBeNull()
        expect(store.size).toBe(1)
    })

    test("a rewriting that looks at the deck → not kept, each deck given its own", () => {
        const store = new RewriteStore()
        expect(store.of([INSTINCT], [SLASH])).toEqual([SLASH])
        expect(store.of([INSTINCT], [STEP])).toEqual([STEP])
        expect(store.size).toBe(0)
    })

    test("a full store → emptied, then filled again", () => {
        const store = new RewriteStore(1)
        store.of([REPEAT_2, SLASH], [])
        store.of([REPEAT_2, STEP], [])
        expect(store.size).toBe(1)
    })

    test("any row with a preparation → kept cards exactly when the row is valid", () => {
        const store = new RewriteStore()
        const rows = sequences([SLASH, STEP, SPELL, FIRE, REPEAT_2], 4, Infinity, new Rng(1))
        for(const row of rows.filter(rewrites)) expect(store.of(row, row) !== null).toBe(chainIsValid(row, row))
    })
})
