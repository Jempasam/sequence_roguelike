import type { Field, ObjectRecord } from "./LayerObject"
import type { MapSource } from "./MapSource"
import { cellKey } from "./LayerWorld"

/** What changed in a cell since its source: fields of its objects, objects gone, objects made in game. */
export interface CellChanges {
    changed: Record<string, Record<string, Field>>
    removed: string[]
    created: ObjectRecord[]
}

/** A partial save as JSON. */
export interface PartialSaveJson {
    nextId: number
    cells: Record<string, CellChanges>
    pending: Record<string, Record<string, unknown>>
}

/**
 * Keeps only what the player and the simulation changed in the world, cell by cell.
 *
 * @remarks
 * Reading a cell gives its records: the base of the source, less the removed objects, with changed fields,
 * plus the objects made in game. The fingerprint of each base is remembered; storing a cell compares its
 * records to them and keeps only the differences. A static object is neither compared nor stored.
 */
export class PartialSave {

    /** A new id for an object made in game, never given twice by this save. */
    public newId(): string {
        return `new:${this.#nextId++}`
    }

    /** The records of a cell: its source with the changes of the save. */
    public read(source: MapSource, level: number, x: number, y: number): ObjectRecord[] {
        const key = cellKey(level, x, y)
        const bases = new Map<string, Base>()
        const changes = this.#cells.get(key)
        const removed = new Set(changes?.removed)
        const records: ObjectRecord[] = []
        for(const base of source.objectsOf(level, x, y)){
            if(removed.has(base.id)) continue
            bases.set(base.id, { record: base, fingerprint: fingerprint(base) })
            const fields = changes?.changed[base.id]
            records.push(fields ? { ...base, fields: { ...base.fields, ...fields } } : base)
        }
        this.#bases.set(key, bases)
        return [...records, ...changes?.created ?? []]
    }

    /** Keeps what the records of a cell changed from what {@link PartialSave.read} gave of it. */
    public store(level: number, x: number, y: number, records: readonly ObjectRecord[]): void {
        const key = cellKey(level, x, y)
        const bases = this.#bases.get(key) ?? new Map<string, Base>()
        const old = this.#cells.get(key)
        const changes: CellChanges = {
            changed: {},
            removed: [...old?.removed ?? []],
            created: [],
        }
        const present = new Set<string>()
        for(const record of records){
            present.add(record.id)
            const base = bases.get(record.id)
            if(!base){
                changes.created.push(record)
                continue
            }
            if(record.static || fingerprint(record) === base.fingerprint) continue
            const fields = changedFields(base.record, record)
            if(Object.keys(fields).length) changes.changed[record.id] = fields
        }
        for(const [id, base] of bases) if(!present.has(id) && !base.record.static) changes.removed.push(id)

        const changed = Object.keys(changes.changed).length
        const empty = !changes.removed.length && !changes.created.length && !changed
        if(empty) this.#cells.delete(key)
        else this.#cells.set(key, changes)
    }

    /** The cells that hold changes. */
    public get size(): number { return this.#cells.size }


    // GENERATION SETTLED //

    /**
     * Is a cell exactly as the source makes it? Nothing is kept for it: no changed field, no object gone or
     * made in game, and no snapshot its parent took of it while it was not loaded.
     *
     * @param parent - The id of the parent of its objects, if they have one.
     */
    public untouched(level: number, x: number, y: number, parent?: string): boolean {
        const key = cellKey(level, x, y)
        if(this.#cells.has(key)) return false
        return parent === undefined || !this.pendingOf(parent).has(key)
    }

    /**
     * Takes a record as the base of its object, in place of what the source gave: for a parent rolled up from
     * children just generated, whose difference with the source comes from the generation and not from the
     * game, so is never stored. A record whose object the save changed is left as it is.
     *
     * @returns Was it taken as the base?
     */
    public settle(level: number, x: number, y: number, record: ObjectRecord): boolean {
        const key = cellKey(level, x, y)
        const base = this.#bases.get(key)?.get(record.id)
        if(!base || this.#cells.get(key)?.changed[record.id]) return false
        this.#bases.get(key)!.set(record.id, { record, fingerprint: fingerprint(record) })
        return true
    }


    // SNAPSHOTS //

    /** Keeps the snapshots a parent took for its children not loaded, by cell key. */
    public keepPending(parent: string, pending: ReadonlyMap<string, unknown>): void {
        if(pending.size) this.#pending.set(parent, new Map(pending))
        else this.#pending.delete(parent)
    }

    /** The snapshots kept for a parent, by cell key. */
    public pendingOf(parent: string): ReadonlyMap<string, unknown> {
        return this.#pending.get(parent) ?? new Map()
    }


    // JSON //

    public toJSON(): PartialSaveJson {
        return {
            nextId: this.#nextId,
            cells: Object.fromEntries(this.#cells),
            pending: Object.fromEntries([...this.#pending].map(([id, map]) =>
                [id, Object.fromEntries(map)])),
        }
    }

    public static fromJSON(json: PartialSaveJson): PartialSave {
        const save = new PartialSave()
        save.#nextId = json.nextId
        for(const [key, changes] of Object.entries(json.cells)) save.#cells.set(key, changes)
        for(const [id, cells] of Object.entries(json.pending)){
            save.#pending.set(id, new Map(Object.entries(cells)))
        }
        return save
    }


    #nextId = 0
    readonly #cells = new Map<string, CellChanges>()
    readonly #bases = new Map<string, Map<string, Base>>()
    readonly #pending = new Map<string, Map<string, unknown>>()
}

/** A base record and its fingerprint. */
interface Base {
    readonly record: ObjectRecord
    readonly fingerprint: string
}

/** The fingerprint of a record: equal for equal kinds and fields, whatever the order of the fields. */
export function fingerprint(record: ObjectRecord): string {
    const fields = Object.keys(record.fields).sort().map(name => [name, record.fields[name]])
    return JSON.stringify([record.kind, fields])
}

/** The fields of a record that differ from its base. */
function changedFields(base: ObjectRecord, record: ObjectRecord): Record<string, Field> {
    const fields: Record<string, Field> = {}
    for(const [name, value] of Object.entries(record.fields)){
        if(base.fields[name] !== value) fields[name] = value
    }
    return fields
}
