import type { Rng } from "../../../base/Rng"

import { CARD_FEATURES, SHOWN_KINDS, SHOWN_PLACES, UNIT_FEATURES, USABLE_BUCKETS } from "./encoding"
import { OUTLOOK_FEATURES } from "./outlook"

/** The numbers between what a chain is foreseen to do and what that adds to its score. */
export const OUTLOOK_HIDDEN = 32

/** The sizes of a network, saved with its weights. */
export interface CortexDims {
    readonly card: number
    readonly unit: number
    readonly usables: number

    /** The numbers of a token. */
    readonly width: number

    /** The heads of the attention, which divide the width. */
    readonly heads: number

    readonly layers: number

    /** The numbers between the two halves of a feed forward. */
    readonly feed: number

    /** The numbers of the state that reads a chain card after card. */
    readonly state: number

    /** The numbers learned for each card known by its key. */
    readonly identity: number
}

export const DEFAULT_DIMS: CortexDims = {
    card: CARD_FEATURES, unit: UNIT_FEATURES, usables: USABLE_BUCKETS,
    width: 64, heads: 4, layers: 2, feed: 128, state: 32, identity: 16,
}

export interface Tensor {
    readonly shape: readonly number[]
    readonly data: ArrayLike<number>
}

/** The weights of a network, as they are saved: its parameters are named as the training names them. */
export interface CortexWeights {
    readonly version: 1
    readonly dims: CortexDims

    /** The keys of the cards whose identity was learned, in the order of the rows of `identity.weight`. */
    readonly identities: readonly string[]

    readonly params: Readonly<Record<string, Tensor>>
}

/** The shape of each parameter of a network. */
export function shapesOf(dims: CortexDims, identities: number): Map<string, number[]> {
    const shapes = new Map<string, number[]>()
    const linear = (name: string, input: number, output: number): void => {
        shapes.set(`${name}.weight`, [output, input])
        shapes.set(`${name}.bias`, [output])
    }
    const norm = (name: string): void => {
        shapes.set(`${name}.weight`, [dims.width])
        shapes.set(`${name}.bias`, [dims.width])
    }
    shapes.set("identity.weight", [identities, dims.identity])
    linear("card1", dims.card + dims.identity, dims.width)
    linear("card2", dims.width, dims.width)
    linear("unit1", dims.unit, dims.width)
    linear("unit2", dims.width, dims.width)
    for(let layer = 0; layer < dims.layers; layer++){
        const name = `layers.${layer}`
        norm(`${name}.norm1`)
        for(const part of ["query", "key", "value", "out"]) linear(`${name}.${part}`, dims.width, dims.width)
        norm(`${name}.norm2`)
        linear(`${name}.up`, dims.width, dims.feed)
        linear(`${name}.down`, dims.feed, dims.width)
    }
    norm("norm")
    linear("ctx", dims.width, dims.state)
    linear("own", dims.width, dims.state)
    linear("loop", dims.state, dims.state)
    linear("start", dims.width, dims.state)
    linear("query", dims.width, dims.state)
    shapes.set("usable.weight", [dims.usables, dims.state])
    shapes.set("place.weight", [SHOWN_PLACES, dims.width])
    shapes.set("kind.weight", [SHOWN_KINDS, dims.width])
    linear("foresee", OUTLOOK_FEATURES, OUTLOOK_HIDDEN)
    linear("setting", dims.width, OUTLOOK_HIDDEN)
    linear("verdict", OUTLOOK_HIDDEN, 1)
    return shapes
}

/** The weights of a network never trained, drawn at random. */
export function randomWeights(rng: Rng, dims: CortexDims = DEFAULT_DIMS): CortexWeights {
    const params: Record<string, Tensor> = {}
    for(const [name, shape] of shapesOf(dims, 0)){
        const size = shape.reduce((product, each) => product * each, 1)
        const data = new Float32Array(size)
        if(name.includes("norm")){
            if(name.endsWith("weight")) data.fill(1)
        }
        else if(!name.endsWith("bias")){
            const spread = 1 / Math.sqrt(shape[shape.length - 1] || 1)
            for(let at = 0; at < size; at++) data[at] = (rng.next() * 2 - 1) * spread
        }
        params[name] = { shape, data }
    }
    return { version: 1, dims, identities: [], params }
}

/**
 * Weights read from what was saved.
 *
 * @throws {@link Error} When they are not those of a network that reads the situations of this game.
 */
export function readWeights(saved: unknown): CortexWeights {
    const weights = saved as CortexWeights
    if(weights?.version !== 1) throw new Error("Unknown version of cortex weights.")
    const { dims, identities, params } = weights
    if(dims.card !== CARD_FEATURES || dims.unit !== UNIT_FEATURES || dims.usables !== USABLE_BUCKETS){
        throw new Error("These cortex weights were trained on another encoding of the situations.")
    }
    if(dims.width % dims.heads !== 0) throw new Error("The heads of cortex weights do not divide their width.")
    for(const [name, shape] of shapesOf(dims, identities.length)){
        const size = shape.reduce((product, each) => product * each, 1)
        if(params[name]?.data.length !== size) throw new Error(`Cortex weights: bad parameter ${name}.`)
    }
    return weights
}
