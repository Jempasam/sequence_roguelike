/**
 * What the player changed in the world, by the name of the object: a chest opened, a fire lit. The world is
 * made again from its seed each time, so this is all that is kept of it besides the traveler.
 *
 * @remarks
 * The state of an object is a word of its kind; an object with no entry is as the generator made it.
 */
export class WorldDelta {

    /** How many objects were changed. */
    public get size(): number { return this.#states.size }

    /** The state of an object, none if it was left as it was made. */
    public get(id: string): string | undefined {
        return this.#states.get(id)
    }

    /** Change the state of an object. */
    public set(id: string, state: string): void {
        this.#states.set(id, state)
    }

    /** The states, as a plain record to save. */
    public toJSON(): Record<string, string> {
        return Object.fromEntries(this.#states)
    }

    /** A delta holding the states of a record. */
    public static fromJSON(json: Readonly<Record<string, string>>): WorldDelta {
        const delta = new WorldDelta()
        for(const [id, state] of Object.entries(json)) delta.set(id, state)
        return delta
    }


    readonly #states = new Map<string, string>()
}
