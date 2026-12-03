import { describe, expect, test } from "vitest"
import { measureStatus } from "@game/core-src/games/mecard/sim/consequence/subs/status/measureStatus"
import { laterChange } from "@game/core-src/games/mecard/sim/consequence/subs/status/StatusSheet"
import { BURN } from "@game/core-src/games/mecard/sim/status/subs/Burn"
import { COUNTER, DODGE } from "@game/core-src/games/mecard/sim/status/subs/Dodge"
import { POISONED } from "@game/core-src/games/mecard/sim/status/subs/Poison"
import { STUNNED } from "@game/core-src/games/mecard/sim/status/subs/Stunned"
import { BLEEDING } from "@game/core-src/games/mecard/sim/status/subs/Wounds"

describe("measureStatus", () => {
    test("a burn → a heart each round, two more rounds at level 3", () => {
        const sheet = measureStatus(BURN)
        expect(sheet.rounds.map(each => each.damage)).toEqual([1, 1])
        expect(laterChange(sheet, 3).damage).toBe(2)
    })

    test("a poison → its level each round, three hearts later at level 3", () => {
        const sheet = measureStatus(POISONED)
        expect(sheet.rounds.map(each => each.damage)).toEqual([2, 1])
        expect(laterChange(sheet, 3).damage).toBe(3)
    })

    test("a dodge → two blows cancelled at level 2, a level lost each step", () => {
        const sheet = measureStatus(DODGE)
        expect(sheet.reactions.find(each => each.stimulus === "shot")?.charges).toBe(2)
        expect(sheet.lostPerStep).toBe(1)
    })

    test("a counter → the attacker stunned back", () => {
        const sheet = measureStatus(COUNTER)
        expect(sheet.reactions.some(each => each.retaliates)).toBe(true)
    })

    test("a stun → the first blow comes late", () => {
        expect(measureStatus(STUNNED).delay).toBeGreaterThan(0)
    })

    test("a bleeding → a walk costs more", () => {
        const walk = measureStatus(BLEEDING).reactions.find(each => each.stimulus === "walk")
        expect(walk?.amplifies).toBe(true)
    })
})
