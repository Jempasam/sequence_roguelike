import { describe, expect, it } from "vitest"

import type { CortexRecord } from "@game/core-src/games/mecard/sim/ai/subs/cortex/record"
import { readRecords, RecordWriter } from "@game/core-src/games/mecard/sim/ai/subs/cortex/recordBytes"

const card = (key: string, token: number) => ({ key, parts: ["part"], features: [0, 1.5, 0, -2], token })

function record(battle: string, keys: readonly string[]): CortexRecord {
    return {
        battle,
        units: [[1, 0, 0.25], [0, 0, 0]],
        reserve: [0],
        cards: keys.map((key, at) => card(key, at === 0 ? 2 : -1)),
        shown: [{ unit: 1, card: 0, place: 3, kind: 2 }],
        chains: [
            { cards: [], usables: [], outlook: [0, 0] }, { cards: [0], usables: [5], outlook: [0.5, 0] },
        ],
        values: [0.5, -1000],
    }
}

/** A record with its numbers as plain lists. */
const plain = (found: CortexRecord): CortexRecord => ({
    ...found,
    units: found.units.map(unit => Array.from(unit)),
    cards: found.cards.map(each => ({ ...each, features: Array.from(each.features) })),
    chains: found.chains.map(each => ({ ...each, outlook: Array.from(each.outlook) })),
})

function joined(...parts: readonly Uint8Array[]): Uint8Array {
    return Uint8Array.from(parts.flatMap(each => [...each]))
}

describe("readRecords", () => {
    const first = record("a", ["Coup", "Garde"])
    const second = record("b", ["Garde", "Élan"])

    it("records written → the same records read", () => {
        const writer = new RecordWriter()
        const { records, spoiled } = readRecords(joined(writer.block(first), writer.block(second)))
        expect(records.map(plain)).toEqual([first, second])
        expect(spoiled).toBe(0)
    })

    it("a record far larger than the room first taken → read whole", () => {
        const keys = Array.from({ length: 600 }, (_, at) => `Carte ${at}`)
        const large = record("a", keys)
        const writer = new RecordWriter()
        const block = writer.block(large)
        expect(block.length).toBeGreaterThan(16_000)
        expect(readRecords(joined(block, writer.block(first))).records.map(plain)).toEqual([large, first])
    })

    it("a record that cannot be written → its cards are told by the next one", () => {
        const writer = new RecordWriter()
        const wrong = { ...first, reserve: [-1] }
        expect(() => writer.block(wrong)).toThrow()
        expect(readRecords(writer.block(first)).records.map(plain)).toEqual([first])
    })

    it("a card already told → not written again, its numbers shared", () => {
        const writer = new RecordWriter()
        const once = writer.block(first)
        const again = writer.block(first)
        expect(again.length).toBeLessThan(once.length)
        const [one, other] = readRecords(joined(once, again)).records
        expect(other.cards[1].features).toBe(one.cards[1].features)
    })

    it("two writers one after the other → each read with its own cards", () => {
        const bytes = joined(new RecordWriter().block(first), new RecordWriter().block(second))
        expect(readRecords(bytes).records.map(plain)).toEqual([first, second])
    })

    it.each([[3], [20]])("a block cut %i bytes short, then others → it alone is passed over", cut => {
        const writer = new RecordWriter()
        const whole = writer.block(first)
        const short = writer.block(first).slice(0, -cut)
        const { records, spoiled } = readRecords(joined(whole, short, new RecordWriter().block(second)))
        expect(records.map(plain)).toEqual([first, second])
        expect(spoiled).toBe(1)
    })

    it("a block cut short at the end → those before are read", () => {
        const writer = new RecordWriter()
        const bytes = joined(writer.block(first), writer.block(first).slice(0, 5))
        expect(readRecords(bytes).records).toHaveLength(1)
    })
})
