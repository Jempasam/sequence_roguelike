import { describe, expect, test } from "vitest"
import type { Card } from "@game/core-src/games/mecard/sim/card/Card"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { THRUST } from "@game/core-src/games/mecard/sim/card/subs/attack/Thrust"
import { MOULD, RALLY } from "@game/core-src/games/mecard/sim/card/subs/chain/Lineage"
import * as Family from "@game/core-src/games/mecard/sim/battle/mecanic/family"

import { battle, chain, MONSTERS, play, unit } from "../../../fixtures"

// --- Tests ---

describe("Moule", () => {
    test("two akin attacks after it → the second becomes the first", () => {
        expect(Family.isKin(SLASH, THRUST, 2)).toBe(true)
        const on = battle()
        const hero = unit(on, 3, 6)
        unit(on, 1, 1, { team: MONSTERS })
        const read: Card[] = []
        on.signals.cardActivated.add(({ cards }) => read.push(...cards))
        play(on, [[hero, chain(MOULD, THRUST, SLASH)]])
        expect(read.filter(card => card === THRUST)).toHaveLength(2)
        expect(read).not.toContain(SLASH)
    })
})

describe("Ralliement", () => {
    test("an akin card in the hand → copied at the end of the chain", () => {
        const on = battle()
        const hero = unit(on, 3, 6, { hand: [SLASH] })
        unit(on, 1, 1, { team: MONSTERS })
        const read: Card[] = []
        on.signals.cardActivated.add(({ cards }) => read.push(...cards))
        play(on, [[hero, chain(RALLY, THRUST)]])
        expect(read).toContain(SLASH)
    })
})
