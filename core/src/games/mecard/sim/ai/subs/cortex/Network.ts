import { Engine } from "./Engine"
import type { CortexCard, Situation } from "./encoding"
import type { CortexDims, CortexWeights } from "./weights"

/**
 * Scores the chains of a situation: each card is encoded, units and cards of the reserve look at each other,
 * then a state reads each chain card after card, once for the beginning chains share. The computing is that
 * of the {@link Engine}.
 */
export class CortexNetwork {

    constructor(weights: CortexWeights){
        this.#engine = new Engine(weights)
        this.dims = weights.dims
    }


    public readonly dims: CortexDims

    /** The score of each chain of a situation, the higher the better. */
    public score(situation: Situation): Float32Array {
        return this.#engine.score(situation, situation.cards.map(card => this.#embed(card)))
    }


    readonly #engine: Engine
    readonly #embedded = new Map<string, Float32Array>()

    /** The embedding of a card, found once for each key. */
    #embed(card: CortexCard): Float32Array {
        let known = this.#embedded.get(card.key)
        if(!known){
            known = this.#engine.embed(card)
            this.#embedded.set(card.key, known)
        }
        return known
    }
}
