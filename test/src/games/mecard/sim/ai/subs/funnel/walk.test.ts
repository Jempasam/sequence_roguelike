import { describe, expect, test } from "vitest"
import { checkPreparation } from "@game/core-src/games/mecard/sim/ai/chains"
import type { Block, Blocks } from "@game/core-src/games/mecard/sim/ai/subs/funnel/blocks"
import { sequences } from "@game/core-src/games/mecard/sim/ai/subs/funnel/candidates"
import {
    chainIsValid, plainRow, rewritten, rewrites,
} from "@game/core-src/games/mecard/sim/ai/subs/funnel/chainIsValid"
import { DEFAULT_WEIGHTS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Rule } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Rule"
import { Tally, weightsInOrder } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Tally"
import { Walk } from "@game/core-src/games/mecard/sim/ai/subs/funnel/walk"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import type { Card } from "@game/core-src/games/mecard/sim/card/Card"
import { resolve } from "@game/core-src/games/mecard/sim/card/CardChain"
import { read, trees } from "@game/core-src/games/mecard/sim/card/Reading"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { REPEAT_2 } from "@game/core-src/games/mecard/sim/card/subs/modifier/RepeatCard"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { FIRE } from "@game/core-src/games/mecard/sim/card/subs/spell/ElementCard"
import { SPELL } from "@game/core-src/games/mecard/sim/card/subs/spell/SpellCard"

describe("Tally", () => {
    test("signals added in an order → told in that order, a signal of 0 too", () => {
        const tally = new Tally()
        tally.add("reachOpened", 1)
        tally.add("heal", 0)
        tally.add("reachOpened", 1)
        expect(Object.entries(tally.signals())).toEqual([["reachOpened", 2], ["heal", 0]])
    })

    test("a copy added to → the tally copied left as it was", () => {
        const first = new Tally()
        first.add("damage", 2)
        const second = new Tally().copy(first)
        second.add("damage", 1)
        second.add("move", 1)
        expect(first.signals()).toEqual({ damage: 2 })
        expect(second.signals()).toEqual({ damage: 3, move: 1 })
    })

    test("a score → each signal times its weight", () => {
        const tally = new Tally()
        tally.add("damage", 2)
        tally.add("cardSpent", 1)
        const expected = DEFAULT_WEIGHTS.damage * 2 + DEFAULT_WEIGHTS.cardSpent
        expect(tally.score(weightsInOrder(DEFAULT_WEIGHTS))).toBe(expected)
    })
})

describe("Walk", () => {
    /** A walk of one rule, a block for each card, counting the blocks read. */
    function counted(){
        const found = new Map<Card, Block>()
        const blocks = {
            of: (cards: readonly Card[]) => cards.map(card => {
                const block = found.get(card) ?? {} as Block
                found.set(card, block)
                return block
            }),
        } as unknown as Blocks
        const read = { blocks: 0 }
        const rule: Rule<number> = {
            start: () => 0,
            read: (before, _, __, ___, tally) => {
                read.blocks++
                tally.add("damage", 1)
                return before + 1
            },
            end: (before, _, __, tally) => tally.add("heal", before),
        }
        return { walk: new Walk([rule], DEFAULT_WEIGHTS, blocks), read }
    }

    const chain = (...cards: Card[]) => ({ cards, usables: [] })

    test("a chain read again after a longer one starting alike → the same signals", () => {
        const { walk } = counted()
        const first = walk.signals(chain(SLASH))
        expect(walk.signals(chain(SLASH, STEP))).toEqual({ damage: 2, heal: 2 })
        expect(walk.signals(chain(SLASH))).toEqual(first)
        expect(first).toEqual({ damage: 1, heal: 1 })
    })

    test("chains starting alike → their start read once, their last block each time", () => {
        const { walk, read } = counted()
        walk.score(chain(SLASH, STEP))
        walk.score(chain(SLASH, SPELL))
        expect(read.blocks).toBe(3)
        walk.score(chain(SLASH, STEP))
        expect(read.blocks).toBe(4)
    })

    test("an empty chain → only the end read", () => {
        const { walk, read } = counted()
        expect(walk.signals(chain())).toEqual({ heal: 0 })
        expect(read.blocks).toBe(0)
    })
})

describe("chainIsValid", () => {
    test("any row → valid exactly when its preparations read whole", () => {
        const rows = sequences([SLASH, STEP, SPELL, FIRE, REPEAT_2], 4, Infinity, new Rng(1))
        expect(rows.some(row => rewrites(row) && chainIsValid(row, row))).toBe(true)
        expect(rows.some(row => !rewrites(row) && !chainIsValid(row, row))).toBe(true)
        for(const row of rows) expect(chainIsValid(row, row)).toBe(checkPreparation(row, row).length === 0)
    })

    test("a row with a preparation → rewritten as resolve does", () => {
        const rows = sequences([SLASH, STEP, SPELL, FIRE, REPEAT_2], 4, Infinity, new Rng(1))
        for(const row of rows.filter(rewrites)){
            expect(rewritten(row, row)).toEqual(resolve(row, null, row).cards)
        }
    })

    test("any row → the trees read finds, each playing as its head does", () => {
        for(const row of sequences([SLASH, STEP, SPELL, FIRE, REPEAT_2], 4, Infinity, new Rng(1))){
            const roots = read(row).roots.map(root => {
                return { first: root.index, last: root.index + root.size - 1, plays: root.active }
            })
            expect(trees(row)).toEqual(roots)
        }
    })

    test("actions taking nothing → a plain row", () => {
        expect(plainRow([SLASH, STEP])).toBe(true)
        expect(plainRow([SPELL, FIRE])).toBe(false)
        expect(plainRow([FIRE])).toBe(false)
    })
})
