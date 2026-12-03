import { FixedStepper } from "../physics/FixedStepper"
import type { Level } from "./Level"
import type { LayerObject, TickContext } from "./LayerObject"

/** A loaded cell of a level, and the objects it ticks. */
export interface Cell {
    readonly level: Level
    readonly x: number
    readonly y: number
    readonly objects: Set<LayerObject>
}

/** Hears the objects that leave the loaded world, to keep them frozen. */
export interface LayerListener {

    /** An object moved to a cell that is not loaded. */
    departed?(object: LayerObject, level: Level, x: number, y: number): void
}

/** The snapshot of a parent taken when the children of one cell left. */
interface Pending {
    readonly cell: string
    readonly before: unknown
}

/**
 * The loaded cells of every level and the objects they tick.
 *
 * @remarks
 * A step ticks the finest levels first; before its objects tick, a coarser level rolls up the objects whose
 * children are loaded. When a cell unloads, the parents of its objects keep a snapshot; when it loads again,
 * they convert its objects from that snapshot to their state now.
 */
export class LayerWorld {

    constructor(
        public readonly levels: readonly Level[],
        private readonly listener: LayerListener = {},
    ) {
        levels.forEach((level, i) => {
            if(level.index !== i) throw new Error(`The level at rank ${i} has the index ${level.index}.`)
        })
        this.#steppers = levels.map(level => new FixedStepper(level.step, 1000))
    }


    /** The loaded cell, if any. */
    public cell(level: number, x: number, y: number): Cell | undefined {
        return this.#cells.get(cellKey(level, x, y))
    }

    /** A loaded object, by id. */
    public find(id: string): LayerObject | undefined {
        return this.#objects.get(id)?.object
    }

    /** The loaded children of an object. */
    public childrenOf(object: LayerObject): readonly LayerObject[] {
        return [...this.#children.get(object.id) ?? []]
    }

    /** The cell holding a loaded object. */
    public cellOf(object: LayerObject): Cell | undefined {
        return this.#objects.get(object.id)?.cell
    }


    // LOADING //

    /**
     * Loads a cell with its objects.
     *
     * @param base - The state of the parents their children were generated at, by parent id: the snapshot
     * of the parents that kept none when these children left (children never loaded, or never saved).
     */
    public load(
        level: number,
        x: number,
        y: number,
        objects: readonly LayerObject[],
        base: ReadonlyMap<string, unknown> = new Map(),
    ): Cell {
        const key = cellKey(level, x, y)
        if(this.#cells.has(key)) throw new Error(`The cell ${key} is already loaded.`)
        const cell: Cell = {
            level: this.levels[level]!,
            x,
            y,
            objects: new Set(),
        }
        this.#cells.set(key, cell)
        for(const object of objects) this.#add(object, cell)

        const parents = new Set(objects.map(object => object.parentId).filter(id => id !== undefined))
        for(const parent of parents){
            const pending = this.#pending.get(parent)
            if(pending?.some(entry => entry.cell === key)) continue
            if(base.has(parent)) this.#pend(parent, key, base.get(parent))
        }
        for(const parent of parents) this.#settle(parent)
        for(const object of objects) this.#settle(object.id)
        return cell
    }

    /** Unloads a cell; its parents keep their snapshot. Returns its objects, frozen. */
    public unload(level: number, x: number, y: number): LayerObject[] {
        const key = cellKey(level, x, y)
        const cell = this.#cells.get(key)
        if(!cell) return []
        const objects = [...cell.objects]
        const parents = new Set(objects.map(object => object.parentId).filter(id => id !== undefined))
        for(const parent of parents){
            const object = this.find(parent)
            if(object) this.#pend(parent, key, object.snapshot())
        }
        for(const object of objects) this.#remove(object)
        this.#cells.delete(key)
        return objects
    }

    /** Adds an object made during the game to a loaded cell. */
    public spawn(object: LayerObject, level: number, x: number, y: number): void {
        const cell = this.cell(level, x, y)
        if(!cell) throw new Error(`The cell ${cellKey(level, x, y)} is not loaded.`)
        this.#add(object, cell)
    }

    /** Removes a destroyed object. */
    public destroy(object: LayerObject): void {
        this.#remove(object)
    }

    /**
     * The snapshots a parent keeps for its children that are not loaded, by cell key: what a save stores to
     * convert them when they come back.
     */
    public pendingOf(parent: string): ReadonlyMap<string, unknown> {
        return new Map((this.#pending.get(parent) ?? []).map(entry => [entry.cell, entry.before]))
    }

    /** Gives back to a parent the snapshots a save kept for its children not loaded, by cell key. */
    public restorePending(parent: string, pending: ReadonlyMap<string, unknown>): void {
        for(const [cell, before] of pending) this.#pend(parent, cell, before)
        this.#settle(parent)
    }


    // TIME //

    /** Runs the steps of every level the time holds, finest first. */
    public advance(dt: number): void {
        this.levels.forEach((level, i) => {
            this.#steppers[i]!.advance(dt, step => this.#step(level, step))
        })
    }

    /** Moves an object to another cell of its level, or out of the loaded world. */
    public transfer(object: LayerObject, x: number, y: number): void {
        const from = this.cellOf(object)
        if(!from) throw new Error(`The object ${object.id} is not loaded.`)
        const to = this.cell(from.level.index, x, y)
        if(to === from) return
        const parent = object.parentId === undefined ? undefined : this.find(object.parentId)
        const target = to ?? { level: from.level, x, y, objects: new Set() }
        if(parent) assertInside(object, target, this.cellOf(parent)!)
        const children = this.childrenOf(object)
        from.objects.delete(object)
        if(to){
            to.objects.add(object)
            this.#objects.set(object.id, { object, cell: to })
        }
        else {
            this.#remove(object)
            this.listener.departed?.(object, from.level, x, y)
        }
        for(const child of children) this.#follow(child, from.level, x - from.x, y - from.y)
    }


    // STEPS //

    #step(level: Level, step: number): void {
        const moves: [LayerObject, number, number][] = []
        const context: TickContext = {
            level,
            transfer: (object, x, y) => moves.push([object, x, y]),
            find: id => this.find(id),
        }
        for(const cell of this.#cells.values()){
            if(cell.level !== level) continue
            for(const object of cell.objects){
                const children = this.#children.get(object.id)
                if(children?.size) object.rollUp([...children])
                object.tick(step, context)
            }
        }
        for(const [object, x, y] of moves) if(this.#objects.has(object.id)) this.transfer(object, x, y)
    }


    // LINKS //

    /** Moves a child along with its parent, which moved by `dx`, `dy` cells of the parent level. */
    #follow(child: LayerObject, parentLevel: Level, dx: number, dy: number): void {
        const cell = this.cellOf(child)
        if(!cell) return
        const ratio = parentLevel.size / cell.level.size
        this.transfer(child, cell.x + dx * ratio, cell.y + dy * ratio)
    }

    #add(object: LayerObject, cell: Cell): void {
        if(this.#objects.has(object.id)) throw new Error(`The object ${object.id} is already loaded.`)
        const parentObject = object.parentId === undefined ? undefined : this.find(object.parentId)
        const parent = parentObject && this.cellOf(parentObject)
        if(parent) assertInside(object, cell, parent)
        for(const child of this.#children.get(object.id) ?? []) assertInside(child, this.cellOf(child)!, cell)
        cell.objects.add(object)
        this.#objects.set(object.id, { object, cell })
        if(object.parentId !== undefined) this.#childSet(object.parentId).add(object)
    }

    #remove(object: LayerObject): void {
        const entry = this.#objects.get(object.id)
        if(!entry) return
        entry.cell.objects.delete(object)
        this.#objects.delete(object.id)
        if(object.parentId !== undefined) this.#children.get(object.parentId)?.delete(object)
    }

    #childSet(parent: string): Set<LayerObject> {
        let set = this.#children.get(parent)
        if(!set){
            set = new Set()
            this.#children.set(parent, set)
        }
        return set
    }

    #pend(parent: string, cell: string, before: unknown): void {
        const pending = (this.#pending.get(parent) ?? []).filter(entry => entry.cell !== cell)
        pending.push({ cell, before })
        this.#pending.set(parent, pending)
    }

    /** Converts the loaded children of a parent that kept a snapshot for their cell. */
    #settle(parent: string): void {
        const object = this.find(parent)
        const pending = this.#pending.get(parent)
        if(!object || !pending) return
        const left: Pending[] = []
        for(const entry of pending){
            const cell = this.#cells.get(entry.cell)
            if(!cell){
                left.push(entry)
                continue
            }
            const children = [...cell.objects].filter(child => child.parentId === parent)
            object.convertDown(entry.before, object.snapshot(), children)
        }
        if(left.length) this.#pending.set(parent, left)
        else this.#pending.delete(parent)
    }


    readonly #steppers: FixedStepper[]
    readonly #cells = new Map<string, Cell>()
    readonly #objects = new Map<string, { object: LayerObject, cell: Cell }>()
    readonly #children = new Map<string, Set<LayerObject>>()
    readonly #pending = new Map<string, Pending[]>()
}

/** Refuses a child outside the cell of its parent: children are kept in the sub-cells of their parent. */
function assertInside(child: LayerObject, cell: Cell, parent: Cell): void {
    if(contains(parent, cell)) return
    throw new Error(
        `The object ${child.id} is in the cell ${cellKey(cell.level.index, cell.x, cell.y)}, outside the cell `
        + `${cellKey(parent.level.index, parent.x, parent.y)} of its parent.`,
    )
}

/** Whether a cell lies inside a cell of a coarser or equal level. */
function contains(outer: Cell, inner: Cell): boolean {
    if(outer.level.size === Infinity) return true
    const ratio = outer.level.size / inner.level.size
    return Math.floor(inner.x / ratio) === outer.x && Math.floor(inner.y / ratio) === outer.y
}

/** The key of a cell. */
export function cellKey(level: number, x: number, y: number): string {
    return `${level}:${x}:${y}`
}
