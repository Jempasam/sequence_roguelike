/**
 * The words visited, one after the other, as a browser keeps its pages: going to a word forgets what lay
 * after the current one, and going back and forward moves along what is kept.
 */
export class History {


    /** The word visited now, none before the first visit. */
    public get current(): number|null {
        return this.#visits.at(this.#at) ?? null
    }

    public get canGoBack(): boolean { return this.#at > 0 }

    public get canGoForward(): boolean { return this.#at < this.#visits.length - 1 }

    /** How many words are kept. */
    public get length(): number { return this.#visits.length }

    /** Visit a word. Visiting the current one again changes nothing. */
    public go(position: number): void {
        if(position === this.current) return
        this.#visits.length = this.#at + 1
        this.#visits.push(position)
        if(this.#visits.length > MAX_VISITS) this.#visits.shift()
        this.#at = this.#visits.length - 1
    }

    /** Go to the word before, none when there is none. */
    public back(): number|null {
        if(!this.canGoBack) return null
        this.#at--
        return this.current
    }

    /** Go to the word after the current one, none when there is none. */
    public forward(): number|null {
        if(!this.canGoForward) return null
        this.#at++
        return this.current
    }


    readonly #visits: number[] = []
    #at = -1
}

/** How many words the history keeps: the oldest is forgotten past it. */
const MAX_VISITS = 500
