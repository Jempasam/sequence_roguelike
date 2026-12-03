import type { ObjectRecord } from "./LayerObject"

/**
 * Where the objects of the world come from before the player changes them: the generator running live, or a
 * map file loaded. The rest of the simulation does not know which.
 */
export interface MapSource {

    /** The objects a cell holds at the start, in their standard form, with ids stable across calls. */
    objectsOf(level: number, x: number, y: number): readonly ObjectRecord[]
}

/** A source reading a map stored as records by cell key (`level:x:y`). */
export class StoredMap implements MapSource {

    constructor(private readonly cells: ReadonlyMap<string, readonly ObjectRecord[]>){}

    public objectsOf(level: number, x: number, y: number): readonly ObjectRecord[] {
        return this.cells.get(`${level}:${x}:${y}`) ?? []
    }
}
