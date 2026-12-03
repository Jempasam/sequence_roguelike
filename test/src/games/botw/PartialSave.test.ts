import { describe, expect, it } from "vitest"
import type { ObjectRecord } from "@game/core-src/games/botw/sim/layers"
import { PartialSave, StoredMap, fingerprint } from "@game/core-src/games/botw/sim/layers"

/** A tree record. */
function tree(id: string, state = "standing"): ObjectRecord {
    return {
        id,
        kind: "tree",
        fields: { state, scale: 1 },
    }
}

/** A map with three trees and a tower in the cell 1:0:0. */
function map(){
    const tower: ObjectRecord = {
        id: "tower",
        kind: "tower",
        fields: {},
        static: true,
    }
    return new StoredMap(new Map([["1:0:0", [tree("a"), tree("b"), tree("c"), tower]]]))
}

/** The records of a cell after a save of them and a reload through JSON. */
function roundTrip(save: PartialSave, records: readonly ObjectRecord[]): ObjectRecord[] {
    save.store(1, 0, 0, records)
    return PartialSave.fromJSON(JSON.parse(JSON.stringify(save))).read(map(), 1, 0, 0)
}

describe("partial save", () => {
    it("fields in another order → the same fingerprint", () => {
        const a: ObjectRecord = { id: "x", kind: "k", fields: { p: 1, q: 2 } }
        const b: ObjectRecord = { id: "x", kind: "k", fields: { q: 2, p: 1 } }
        expect(fingerprint(a)).toBe(fingerprint(b))
    })

    it("a parent settled from children just generated → its difference with the source not stored", () => {
        const save = new PartialSave()
        expect(save.untouched(0, 0, 0, "a")).toBe(true)
        save.read(map(), 1, 0, 0)
        const fewer = tree("a", "thinner")
        expect(save.settle(1, 0, 0, fewer)).toBe(true)
        save.store(1, 0, 0, [fewer, tree("b"), tree("c")])
        expect(save.size).toBe(0)
    })

    it("a cell changed, or a snapshot of it pending → not untouched, and a changed parent not settled", () => {
        const save = new PartialSave()
        save.read(map(), 1, 0, 0)
        save.keepPending("a", new Map([["0:0:0", 3]]))
        expect(save.untouched(0, 0, 0, "a")).toBe(false)
        save.store(1, 0, 0, [tree("a", "burnt"), tree("b"), tree("c")])
        expect(save.untouched(1, 0, 0)).toBe(false)
        expect(save.settle(1, 0, 0, tree("a", "thinner"))).toBe(false)
    })

    it("a cell left as its source → nothing stored", () => {
        const save = new PartialSave()
        save.store(1, 0, 0, save.read(map(), 1, 0, 0))
        expect(save.size).toBe(0)
    })

    it("a tree cut → only its changed field is stored, and it comes back cut", () => {
        const save = new PartialSave()
        const records = save.read(map(), 1, 0, 0).map(record => record.id === "b" ? tree("b", "cut") : record)
        save.store(1, 0, 0, records)
        expect(save.toJSON().cells["1:0:0"]).toEqual({
            changed: { b: { state: "cut" } },
            removed: [],
            created: [],
        })
        expect(roundTrip(save, records).find(record => record.id === "b")?.fields.state).toBe("cut")
    })

    it("a tree destroyed → a tombstone, and it does not come back", () => {
        const save = new PartialSave()
        const records = save.read(map(), 1, 0, 0).filter(record => record.id !== "a")
        expect(roundTrip(save, records).map(record => record.id)).toEqual(["b", "c", "tower"])
    })

    it("an object made in game → stored whole, with an id never given twice", () => {
        const save = new PartialSave()
        const sapling = tree(save.newId())
        const records = [...save.read(map(), 1, 0, 0), sapling]
        expect(roundTrip(save, records)).toContainEqual(sapling)
        expect(save.newId()).not.toBe(sapling.id)
    })

    it("a static object changed → never stored", () => {
        const save = new PartialSave()
        const records = save.read(map(), 1, 0, 0).map(record => record.id === "tower"
            ? { ...record, fields: { painted: true } }
            : record)
        save.store(1, 0, 0, records)
        expect(save.size).toBe(0)
    })

    it("a cell changed back to its source → its changes are forgotten", () => {
        const save = new PartialSave()
        const base = save.read(map(), 1, 0, 0)
        save.store(1, 0, 0, base.map(record => record.id === "a" ? tree("a", "burnt") : record))
        save.store(1, 0, 0, save.read(map(), 1, 0, 0).map(record => record.id === "a" ? tree("a") : record))
        expect(save.size).toBe(0)
    })

    it("snapshots kept for a parent → back through JSON", () => {
        const save = new PartialSave()
        save.keepPending("forest", new Map([["0:0:0", { burnt: 0.2 }]]))
        const back = PartialSave.fromJSON(JSON.parse(JSON.stringify(save)))
        expect(back.pendingOf("forest").get("0:0:0")).toEqual({ burnt: 0.2 })
    })
})
