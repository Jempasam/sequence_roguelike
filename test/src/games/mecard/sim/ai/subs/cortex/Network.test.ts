import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { SHOWN_KINDS, SHOWN_PLACES } from "@game/core-src/games/mecard/sim/ai/subs/cortex/encoding"
import { OUTLOOK_FEATURES } from "@game/core-src/games/mecard/sim/ai/subs/cortex/outlook"
import { OUTLOOK_HIDDEN } from "@game/core-src/games/mecard/sim/ai/subs/cortex/weights"
import type { Situation } from "@game/core-src/games/mecard/sim/ai/subs/cortex/encoding"
import { Engine } from "@game/core-src/games/mecard/sim/ai/subs/cortex/Engine"
import { CortexNetwork } from "@game/core-src/games/mecard/sim/ai/subs/cortex/Network"
import type { CortexRecord } from "@game/core-src/games/mecard/sim/ai/subs/cortex/record"
import { CortexTrainer, splitRecords, teaches } from "@game/core-src/games/mecard/sim/ai/subs/cortex/Trainer"
import type { CortexWeights, Tensor } from "@game/core-src/games/mecard/sim/ai/subs/cortex/weights"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"

interface Fixture {
    readonly weights: unknown
    readonly situation: {
        readonly units: number[][]
        readonly reserve: number[]
        readonly cards: { key: string, parts: string[], features: number[], token: number }[]
        readonly chains: { cards: number[], usables: number[] }[]
    }
    readonly values: number[]
    readonly scores: number[]
    readonly loss: number
    readonly grads: Record<string, number[]>
}

/** The scores, loss and gradients PyTorch gave a small network, kept as the reference of the engine. */
const fixture = JSON.parse(
    readFileSync(fileURLToPath(new URL("parity.json", import.meta.url)), "utf8"),
) as Fixture

/** Not read by `readWeights`: the reference keeps the sizes of the encoding it was made with. */
const reference = fixture.weights as CortexWeights

/** Parameters the reference never knew, which read nothing in a situation showing no card. */
const unshown = (rows: number): Tensor => {
    const size = rows * reference.dims.width
    const data = Array.from({ length: size }, (_, at) => Math.sin(at))
    return { shape: [rows, reference.dims.width], data }
}

/** A parameter the reference never knew, filled the same way each time. */
const filled = (shape: number[], value: (at: number) => number): Tensor => {
    const size = shape.reduce((product, each) => product * each, 1)
    return { shape, data: Array.from({ length: size }, (_, at) => value(at)) }
}

/** The weights of the reference, with what reads the outlooks giving them the worth `verdict` says. */
function weighing(verdict: (at: number) => number): CortexWeights {
    return {
        ...reference,
        params: {
            ...reference.params, "place.weight": unshown(SHOWN_PLACES), "kind.weight": unshown(SHOWN_KINDS),
            "foresee.weight": filled([OUTLOOK_HIDDEN, OUTLOOK_FEATURES], at => Math.sin(at) / 4),
            "foresee.bias": filled([OUTLOOK_HIDDEN], at => Math.cos(at) / 4),
            "setting.weight": filled([OUTLOOK_HIDDEN, reference.dims.width], at => Math.sin(at + 1) / 4),
            "setting.bias": filled([OUTLOOK_HIDDEN], at => Math.cos(at + 1) / 4),
            "verdict.weight": filled([1, OUTLOOK_HIDDEN], verdict),
            "verdict.bias": filled([1], () => 0),
        },
    }
}

/** Outlooks add nothing: the reference holds. */
const weights = weighing(() => 0)

/** Outlooks weigh in the scores. */
const heeding = weighing(at => Math.sin(at + 2) / 4)

const outlookFor = (chain: number): number[] => Array.from({ length: OUTLOOK_FEATURES }, (_, at) => {
    return Math.sin(chain * 7 + at)
})

const situation: Situation = {
    ...fixture.situation,
    shown: [],
    units: fixture.situation.units.map(unit => Float32Array.from(unit)),
    cards: fixture.situation.cards.map(card => ({ ...card, features: Float32Array.from(card.features) })),
    chains: fixture.situation.chains.map((chain, at) => ({ ...chain, outlook: outlookFor(at) })),
}

const record: CortexRecord = {
    battle: "a", ...fixture.situation, shown: [], chains: situation.chains, values: fixture.values,
}

/** The situation of the reference with cards known of its second unit. */
const showing: Situation = {
    ...situation,
    shown: [
        { unit: 1, card: 0, place: 0, kind: 1 }, { unit: 1, card: 1, place: 1, kind: 1 },
        { unit: 1, card: 2, place: 0, kind: 2 },
    ],
}

describe("CortexNetwork", () => {
    it("weights of the reference → the scores PyTorch gave", () => {
        const scores = new CortexNetwork(weights).score(situation)
        expect(scores.length).toBe(fixture.scores.length)
        fixture.scores.forEach((expected, at) => expect(scores[at]).toBeCloseTo(expected, 4))
    })

    it("chains sharing their beginning → the score each has alone", () => {
        const network = new CortexNetwork(weights)
        const together = network.score(situation)
        situation.chains.forEach((chain, at) => {
            const [alone] = network.score({ ...situation, chains: [chain] })
            expect(alone).toBeCloseTo(together[at], 5)
        })
    })
})

describe("Engine", () => {
    it("weights read back → those it was made of", () => {
        const read = new Engine(weights).weights()
        for(const [name, tensor] of Object.entries(weights.params)){
            const found = Array.from(read.params[name].data)
            expect(found).toEqual(Array.from(Float32Array.from(tensor.data)))
        }
    })

    it("a decision judged → the loss and every gradient PyTorch gave", () => {
        const engine = new Engine(weights)
        const { loss } = engine.judge(situation, fixture.values, 1)
        expect(loss).toBeCloseTo(fixture.loss, 4)
        const grads = engine.gradients()
        for(const [name, expected] of Object.entries(fixture.grads)){
            expected.forEach((value, at) => expect(grads[name].data[at], `${name}[${at}]`).toBeCloseTo(value, 4))
        }
    })

    it("cards shown of another unit → other scores", () => {
        const network = new CortexNetwork(weights)
        const without = network.score(situation)
        const told = network.score(showing)
        expect(Array.from(told)).not.toEqual(Array.from(without))
    })

    /** The loss moved by nudging every parameter along its gradient, over what the gradients foretell. */
    const alongGradients = (judged: Situation, weights = heeding): number => {
        const engine = new Engine(weights)
        engine.judge(judged, fixture.values, 1)
        const grads = engine.gradients()
        const nudge = 1e-2
        const moved = (way: number): number => {
            const entries = Object.entries(weights.params)
            const params = Object.fromEntries(entries.map(([name, { shape, data }]) => {
                const moved = Array.from(data, (value, at) => value + way * grads[name].data[at])
                return [name, { shape, data: moved }]
            }))
            return new Engine({ ...weights, params }).judge(judged, fixture.values, 0).loss
        }
        const squares = Object.values(grads).flatMap(({ data }) => Array.from(data, each => each * each))
        const length = squares.reduce((sum, each) => sum + each, 0)
        return (moved(nudge) - moved(-nudge)) / (2 * nudge) / length
    }

    it("no card shown, the parameters nudged along their gradients → the loss moves by as much", () => {
        expect(alongGradients(situation)).toBeCloseTo(1, 1)
    })

    it("cards shown, the parameters nudged along their gradients → the loss moves by as much", () => {
        expect(alongGradients(showing)).toBeCloseTo(1, 1)
    })

    const added = ["place.weight", "kind.weight", "foresee.weight", "setting.weight", "verdict.weight"]

    it("outlooks heeded → other scores", () => {
        const without = new CortexNetwork(weights).score(situation)
        expect(Array.from(new CortexNetwork(heeding).score(situation))).not.toEqual(Array.from(without))
    })

    it.each(added)("%s nudged alone → the loss moves as its gradient says", name => {
        const weights = heeding
        const engine = new Engine(weights)
        engine.judge(showing, fixture.values, 1)
        const grads = Array.from(engine.gradients()[name].data)
        const larger = (best: number, index: number): number => {
            return Math.abs(grads[index]) > Math.abs(grads[best]) ? index : best
        }
        const at = [...grads.keys()].reduce(larger, 0)
        const nudge = 1e-2
        const moved = (way: number): number => {
            const { shape, data } = weights.params[name]
            const changed = Array.from(data, (value, index) => index === at ? value + way : value)
            const params = { ...weights.params, [name]: { shape, data: changed } }
            return new Engine({ ...weights, params }).judge(showing, fixture.values, 0).loss
        }
        expect(grads[at]).not.toBe(0)
        expect((moved(nudge) - moved(-nudge)) / (2 * nudge) / grads[at]).toBeCloseTo(1, 1)
    })
})

describe("CortexTrainer", () => {
    it("steps on a decision → its loss goes down", () => {
        const trainer = new CortexTrainer(weights, [record], new Rng(1), { rate: 1e-2, batch: 1, hidden: 0 })
        const before = trainer.measure([record]).loss
        for(let step = 0; step < 50; step++) trainer.step()
        expect(trainer.measure([record]).loss).toBeLessThan(before - 0.05)
    })

    it("a card the weights do not know → it is given an identity", () => {
        const trainer = new CortexTrainer(weights, [record], new Rng(1))
        expect(trainer.weights().identities).toEqual(["a", "b", "held", "unknown"])
    })

    it("a decision whose chains are all worth the same → nothing to learn from", () => {
        expect(teaches({ ...record, values: [1, 1, 1, 1] })).toBe(false)
        expect(teaches(record)).toBe(true)
    })

    it("records split → the decisions of a battle all on one side", () => {
        const records = ["a", "a", "b", "b", "c"].map(battle => ({ ...record, battle }))
        const { training, checking } = splitRecords(records, 0.3, new Rng(1))
        expect(training.length + checking.length).toBe(records.length)
        const learned = new Set(training.map(each => each.battle))
        expect(checking.some(each => learned.has(each.battle))).toBe(false)
    })
})
