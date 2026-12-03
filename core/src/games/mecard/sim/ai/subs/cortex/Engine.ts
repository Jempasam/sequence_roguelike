import * as engine from "./engine.c"
import type { CortexCard, Situation } from "./encoding"
import { shapesOf } from "./weights"
import type { CortexDims, CortexWeights, Tensor } from "./weights"

const sizeOf = (shape: readonly number[]): number => shape.reduce((product, each) => product * each, 1)

/** The rows of the identities of a card: its own, else those of the cards it holds the network knows. */
export function identityRows(identities: ReadonlyMap<string, number>, card: Pick<CortexCard, "key"|"parts">): number[] {
    const own = identities.get(card.key)
    return own === undefined ? card.parts.flatMap(part => identities.get(part) ?? []) : [own]
}

/** What a decision is written as for the engine: its integers, see `Decision` of network.h. */
function integersOf(situation: Situation, rows: readonly (readonly number[])[]): number[] {
    const { units, reserve, cards, shown, chains } = situation
    const found = [units.length, reserve.length, cards.length, chains.length, shown.length]
    const lists = (each: readonly (readonly number[])[]): void => {
        let end = 0
        found.push(end)
        for(const list of each) found.push(end += list.length)
        for(const list of each) for(const item of list) found.push(item)
    }
    for(const card of reserve) found.push(card)
    for(const card of cards) found.push(card.token)
    for(const each of shown) found.push(each.unit)
    for(const each of shown) found.push(each.card)
    for(const each of shown) found.push(each.place)
    for(const each of shown) found.push(each.kind)
    lists(rows)
    lists(chains.map(chain => chain.cards))
    lists(chains.map(chain => chain.usables))
    return found
}

function writeIntegers(values: readonly number[]): void {
    const at = engine.integerInput(values.length)
    new Int32Array(engine.memory.buffer, at, values.length).set(values)
}

function writeNumbers(parts: readonly ArrayLike<number>[]): void {
    const size = parts.reduce((sum, part) => sum + part.length, 0)
    const start = engine.numberInput(size)
    const view = new Float32Array(engine.memory.buffer, start, size)
    let at = 0
    for(const part of parts){
        view.set(part, at)
        at += part.length
    }
}

/** A copy of what the engine answered: the next call writes over it. */
function answered(count: number): Float32Array {
    return new Float32Array(engine.memory.buffer, engine.output(), count).slice()
}

/** A network held by the engine written in C, with the weights it was made of. */
export class Engine {

    constructor(weights: CortexWeights){
        const { card, unit, usables, width, heads, layers, feed, state, identity } = weights.dims
        this.dims = weights.dims
        this.identities = weights.identities
        this.#rows = new Map(weights.identities.map((key, row) => [key, row]))
        this.#handle = engine.createNetwork(
            card, unit, usables, width, heads, layers, feed, state, identity, weights.identities.length,
        )
        if(this.#handle === 0) throw new Error("The cortex engine cannot hold such a network.")
        this.#shapes = shapesOf(weights.dims, weights.identities.length)
        const size = [...this.#shapes.values()].reduce((sum, shape) => sum + sizeOf(shape), 0)
        const count = engine.parameterCount(this.#handle)
        if(count !== size) throw new Error(`The cortex engine lays ${count} parameters, the shapes ${size}.`)
        const view = this.#view(engine.parameters(this.#handle))
        let at = 0
        for(const [name, shape] of this.#shapes){
            view.set(weights.params[name].data, at)
            at += sizeOf(shape)
        }
    }


    public readonly dims: CortexDims
    public readonly identities: readonly string[]

    /** The embedding of a card, which does not hang on any decision. */
    public embed(card: CortexCard): Float32Array {
        const rows = identityRows(this.#rows, card)
        writeIntegers(rows)
        writeNumbers([card.features])
        engine.embedCard(this.#handle, rows.length)
        return answered(this.dims.width)
    }

    /** The score of each chain of a situation, from the embedding of each of its cards. */
    public score(situation: Situation, embedded: readonly Float32Array[]): Float32Array {
        writeIntegers(integersOf(situation, situation.cards.map(() => [])))
        writeNumbers([...situation.units, ...embedded, ...situation.chains.map(chain => chain.outlook)])
        engine.score(this.#handle)
        return answered(situation.chains.length)
    }

    /**
     * How far the network ranks the chains of a situation from their values.
     *
     * @param weight - The share of the loss whose gradients are added, 0 to only measure it.
     * @param hidden - Does a card lose its identity this time?
     */
    public judge(
        situation: Situation, values: readonly number[], weight: number, hidden: () => boolean = () => false,
    ): { loss: number, scores: Float32Array } {
        const rows = situation.cards.map(card => {
            const found = identityRows(this.#rows, card)
            return found.length > 0 && hidden() ? [] : found
        })
        writeIntegers(integersOf(situation, rows))
        const features = situation.cards.map(card => card.features)
        const outlooks = situation.chains.map(chain => chain.outlook)
        writeNumbers([...situation.units, ...features, ...outlooks, values])
        const loss = engine.judge(this.#handle, weight)
        return { loss, scores: answered(situation.chains.length) }
    }

    /** One step of the optimizer against the gradients added since the last one. */
    public step(rate: number, bound: number): void {
        engine.step(this.#handle, rate, bound)
    }

    /** The weights as the engine holds them now. */
    public weights(): CortexWeights {
        const params = this.#read(engine.parameters(this.#handle))
        return { version: 1, dims: this.dims, identities: this.identities, params }
    }

    /** The gradients added since the last step, by parameter. */
    public gradients(): Record<string, Tensor> {
        return this.#read(engine.gradients(this.#handle))
    }

    /** Let go of the memory of the network: it cannot be used afterwards. */
    public destroy(): void {
        engine.destroyNetwork(this.#handle)
        this.#handle = 0
    }


    #handle: number
    readonly #rows: ReadonlyMap<string, number>
    readonly #shapes: ReadonlyMap<string, readonly number[]>

    /** A view of one number for each parameter, to make again after any call to the engine. */
    #view(at: number): Float32Array {
        return new Float32Array(engine.memory.buffer, at, engine.parameterCount(this.#handle))
    }

    #read(start: number): Record<string, Tensor> {
        const view = this.#view(start)
        const found: Record<string, Tensor> = {}
        let at = 0
        for(const [name, shape] of this.#shapes){
            found[name] = { shape, data: Array.from(view.subarray(at, at += sizeOf(shape))) }
        }
        return found
    }
}
