import { SIGNALS } from "./FunnelParameters"
import type { Signal, Signals, Weights } from "./FunnelParameters"

const PLACES = SIGNALS.map((signal, at) => [signal, at])

/** The place of each signal in the arrays of a tally. */
const PLACE = Object.fromEntries(PLACES) as Readonly<Record<Signal, number>>

/** The weights of the signals, each at the place of its signal in a tally. */
export function weightsInOrder(weights: Weights): Float64Array {
    return Float64Array.from(SIGNALS, signal => weights[signal])
}

/**
 * How much of each signal the rules saw, as numbers in arrays, so one is copied and scored at little cost. It
 * remembers the order the signals first came in, a signal of 0 too: the score adds them up in that order, so
 * the same chain always gives the same score to the last bit.
 */
export class Tally {

    /** Become a copy of another, which is left as it is. */
    public copy(from: Tally): this {
        this.#values.set(from.#values)
        this.#seen.set(from.#seen)
        // The order is shared until a new signal comes, which few chains bring.
        this.#order = from.#order
        this.#owned = false
        return this
    }

    public add(signal: Signal, value: number): void {
        const at = PLACE[signal]
        if(this.#seen[at] === 0){
            if(!this.#owned){
                this.#order = [...this.#order]
                this.#owned = true
            }
            this.#order.push(at)
            this.#seen[at] = 1
        }
        this.#values[at] += value
    }

    /** @param weights - As {@link weightsInOrder} gives them. */
    public score(weights: Float64Array): number {
        let score = 0
        for(const at of this.#order) score += weights[at] * this.#values[at]
        return score
    }

    /** The signals seen, by their names, in the order they first came in. */
    public signals(): Signals {
        const signals: Signals = {}
        for(const at of this.#order) signals[SIGNALS[at]] = this.#values[at]
        return signals
    }


    readonly #values = new Float64Array(SIGNALS.length)

    /** The places of the signals seen, in the order they first came in. */
    #order: number[] = []

    /** 1 for each place seen. */
    readonly #seen = new Uint8Array(SIGNALS.length)

    /** Is the order its own, rather than that of the tally it copied? */
    #owned = true
}
