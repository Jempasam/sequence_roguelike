import type { Rng } from "../../../base/Rng"

import { Engine } from "./Engine"
import type { Situation } from "./encoding"
import type { CortexRecord } from "./record"
import type { CortexWeights, Tensor } from "./weights"

/** The bound the length of the gradients of a step is held under. */
const GRADIENT_BOUND = 1

/** How far apart the values of a decision must be for it to tell its chains apart. */
const TOLD_APART = 1e-6

/** The values a chain is worth at most, either way: those of the loss. */
const VALUE_BOUND = 10

const bounded = (value: number): number => Math.max(-VALUE_BOUND, Math.min(VALUE_BOUND, value))

/** Does a decision tell chains apart, so something can be learned from it? */
export function teaches({ values }: CortexRecord): boolean {
    const held = values.map(bounded)
    return held.length > 1 && Math.max(...held) - Math.min(...held) > TOLD_APART
}

/** Records for training and for checking, the decisions of a battle all on one side. */
export function splitRecords(
    records: readonly CortexRecord[], share: number, rng: Rng,
): { training: CortexRecord[], checking: CortexRecord[] } {
    const battles = [...new Set(records.map(record => record.battle))].sort()
    rng.shuffle(battles)
    const count = battles.length > 1 ? Math.max(1, Math.round(battles.length * share)) : 0
    const held = new Set(battles.slice(0, count))
    return {
        training: records.filter(record => !held.has(record.battle)),
        checking: records.filter(record => held.has(record.battle)),
    }
}

/** Weights knowing the identity of more cards: those it did not know get one drawn at random, small. */
export function withIdentities(weights: CortexWeights, keys: Iterable<string>, rng: Rng): CortexWeights {
    const known = new Set(weights.identities)
    const added = [...new Set(keys)].filter(key => !known.has(key)).sort()
    if(added.length === 0) return weights
    const identities = [...weights.identities, ...added]
    const width = weights.dims.identity
    const drawn = Array.from({ length: added.length * width }, () => (rng.next() * 2 - 1) * 0.1)
    const rows: Tensor = {
        shape: [identities.length, width],
        data: [...Array.from(weights.params["identity.weight"].data), ...drawn],
    }
    return { ...weights, identities, params: { ...weights.params, "identity.weight": rows } }
}

/** Numbers as the engine reads them, themselves when they already are: records read from bytes share them. */
function floatsOf(values: ArrayLike<number>): Float32Array {
    return values instanceof Float32Array ? values : Float32Array.from(values)
}

function situationOf({ units, reserve, cards, shown, chains }: CortexRecord): Situation {
    return {
        units: units.map(floatsOf),
        reserve,
        cards: cards.map(card => ({ ...card, features: floatsOf(card.features) })),
        shown,
        chains,
    }
}

/** A record ready to be learned from. */
interface Example {
    readonly situation: Situation
    readonly values: readonly number[]
}

/** How well a network ranks the chains of some decisions. */
export interface Measure {
    /** The mean loss. */
    readonly loss: number

    /** How often the chain scored best is one of the best played, from 0 to 1. */
    readonly found: number
}

export interface TrainerOptions {
    /** The rate of the optimizer. */
    readonly rate: number

    /** The decisions learned from at each step. */
    readonly batch: number

    /** The chance a card loses its identity while it is learned from, so the network reads its numbers. */
    readonly hidden: number
}

export const TRAINER_DEFAULTS: TrainerOptions = { rate: 2e-3, batch: 8, hidden: 0.1 }

/** Teaches a network to rank chains as playing them showed. */
export class CortexTrainer {

    /**
     * @param start - The weights it starts from, given the identity of every card of the records.
     * @param records - The decisions it learns from, each telling its chains apart.
     */
    constructor(
        start: CortexWeights,
        records: readonly CortexRecord[],
        private readonly rng: Rng,
        private readonly options: TrainerOptions = TRAINER_DEFAULTS,
    ){
        if(records.length === 0) throw new Error("No decision to learn from.")
        const keys = records.flatMap(record => record.cards.map(card => card.key))
        this.#engine = new Engine(withIdentities(start, keys, rng))
        this.#examples = records.map(record => ({ situation: situationOf(record), values: record.values }))
    }


    /** Learn from the next decisions, then take a step. Their mean loss is returned. */
    public step(): number {
        const { batch, hidden, rate } = this.options
        let total = 0
        for(let at = 0; at < batch; at++){
            if(this.#left.length === 0){
                this.#left = [...this.#examples]
                this.rng.shuffle(this.#left)
            }
            const { situation, values } = this.#left.pop()!
            total += this.#engine.judge(situation, values, 1 / batch, () => this.rng.next() < hidden).loss
        }
        this.#engine.step(rate, GRADIENT_BOUND)
        return total / batch
    }

    /** How well it ranks the chains of some decisions, not a number for none. It learns nothing. */
    public measure(records: readonly CortexRecord[]): Measure {
        let loss = 0
        let found = 0
        for(const record of records){
            const judged = this.#engine.judge(situationOf(record), record.values, 0)
            loss += judged.loss
            const values = record.values.map(bounded)
            const first = judged.scores.indexOf(Math.max(...judged.scores))
            if(values[first] >= Math.max(...values) - TOLD_APART) found++
        }
        return { loss: loss / records.length, found: found / records.length }
    }

    public weights(): CortexWeights {
        return this.#engine.weights()
    }

    /** Let go of the memory of its network: it cannot be used afterwards. */
    public destroy(): void {
        this.#engine.destroy()
    }


    readonly #engine: Engine
    readonly #examples: readonly Example[]
    #left: Example[] = []
}
