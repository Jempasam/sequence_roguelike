import type { CortexRecord, RecordedCard } from "./record"

/**
 * Records written in bytes, one block each, so a file grows by appending. A block is a mark, the length of
 * its payload, then the payload. The cards are written once: a block holds those no block before it told,
 * then its decision naming cards by the order they were told in. A block may start such a dictionary anew,
 * as a writer does with its first: several writers may follow each other in a file.
 *
 * @remarks
 * Little endian. A vector is its length, the count of its numbers that are not zero, then each of those as
 * its place and a float.
 */
export const RECORD_MARK = 0x32585443

/** The bytes before the payload of a block: its mark and its length. */
const HEADER = 8

const STARTS_DICTIONARY = 1

class Output {

    private bytes = new Uint8Array(4096)
    private view = new DataView(this.bytes.buffer)
    private at = 0

    // THE ROOM IS TAKEN BEFORE THE VIEW IS READ: TAKING IT MAY MAKE ANOTHER //
    public byte(value: number): void {
        const at = this.take(1, value, 0xff)
        this.view.setUint8(at, value)
    }

    public short(value: number): void {
        const at = this.take(2, value, 0xffff)
        this.view.setUint16(at, value, true)
    }

    public signed(value: number): void {
        const at = this.take(2, 0, 0)
        this.view.setInt16(at, value, true)
    }

    public long(value: number): void {
        const at = this.take(4, value, 0xffffffff)
        this.view.setUint32(at, value, true)
    }

    public float(value: number): void {
        const at = this.take(4, 0, 0)
        this.view.setFloat32(at, value, true)
    }

    public text(value: string): void {
        const encoded = new TextEncoder().encode(value)
        this.short(encoded.length)
        const at = this.take(encoded.length, 0, 0)
        this.bytes.set(encoded, at)
    }

    public vector(values: ArrayLike<number>): void {
        const places: number[] = []
        for(let at = 0; at < values.length; at++) if(values[at] !== 0) places.push(at)
        this.short(values.length)
        this.short(places.length)
        for(const place of places){
            this.short(place)
            this.float(values[place])
        }
    }

    /** What was written, behind the header of a block. */
    public block(): Uint8Array {
        const block = new Uint8Array(HEADER + this.at)
        const view = new DataView(block.buffer)
        view.setUint32(0, RECORD_MARK, true)
        view.setUint32(4, this.at, true)
        block.set(this.bytes.subarray(0, this.at), HEADER)
        return block
    }

    /** The place of the next bytes, once room is made for them and the number they are to hold checked. */
    private take(size: number, value: number, most: number): number {
        if(value > most || value < 0) throw new Error(`A record cannot hold the number ${value} there.`)
        while(this.at + size > this.bytes.length){
            const grown = new Uint8Array(this.bytes.length * 2)
            grown.set(this.bytes)
            this.bytes = grown
            this.view = new DataView(grown.buffer)
        }
        this.at += size
        return this.at - size
    }
}

class Input {

    private readonly view: DataView
    private at = 0

    constructor(private readonly bytes: Uint8Array){
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    }

    public byte(): number { return this.view.getUint8(this.take(1)) }

    public short(): number { return this.view.getUint16(this.take(2), true) }

    public signed(): number { return this.view.getInt16(this.take(2), true) }

    public long(): number { return this.view.getUint32(this.take(4), true) }

    public float(): number { return this.view.getFloat32(this.take(4), true) }

    public text(): string {
        const length = this.short()
        const at = this.take(length)
        return new TextDecoder().decode(this.bytes.subarray(at, at + length))
    }

    public vector(): Float32Array {
        const found = new Float32Array(this.short())
        for(let left = this.short(); left > 0; left--){
            const place = this.short()
            found[place] = this.float()
        }
        return found
    }

    public list<T>(count: number, item: () => T): T[] {
        return Array.from({ length: count }, item)
    }

    /** @throws {@link RangeError} Past the end of the payload. */
    private take(size: number): number {
        if(this.at + size > this.bytes.length) throw new RangeError("A record ends before its time.")
        this.at += size
        return this.at - size
    }
}

type Card = Omit<RecordedCard, "token">

/** Writes records one after the other, telling each card once. */
export class RecordWriter {

    /** The block of a record, to append after those written before it. */
    public block(record: CortexRecord): Uint8Array {
        const out = new Output()
        out.byte(this.#cards.size === 0 ? STARTS_DICTIONARY : 0)
        out.text(record.battle)

        // THE CARDS NOT TOLD YET //
        const added: Card[] = []
        const fresh = new Map<string, number>()
        const names = record.cards.map(card => {
            const told = `${card.key}\n${card.parts.join("\n")}\n${Array.from(card.features).join(",")}`
            let name = this.#cards.get(told) ?? fresh.get(told)
            if(name === undefined){
                name = this.#cards.size + fresh.size
                fresh.set(told, name)
                added.push(card)
            }
            return name
        })
        out.short(added.length)
        for(const card of added){
            out.text(card.key)
            out.byte(card.parts.length)
            for(const part of card.parts) out.text(part)
            out.vector(card.features)
        }

        // THE DECISION //
        out.byte(record.units.length)
        for(const unit of record.units) out.vector(unit)
        out.short(record.cards.length)
        record.cards.forEach((card, at) => {
            out.long(names[at])
            out.signed(card.token)
        })
        out.short(record.reserve.length)
        for(const card of record.reserve) out.short(card)
        out.short(record.shown.length)
        for(const { unit, card, place, kind } of record.shown){
            out.byte(unit)
            out.short(card)
            out.byte(place)
            out.byte(kind)
        }
        out.short(record.chains.length)
        record.chains.forEach((chain, at) => {
            out.byte(chain.cards.length)
            for(const card of chain.cards) out.short(card)
            out.byte(chain.usables.length)
            for(const usable of chain.usables) out.byte(usable)
            out.vector(chain.outlook)
            out.float(record.values[at])
        })
        // THE CARDS COUNT AS TOLD ONCE THEIR BLOCK IS WHOLE //
        for(const [told, name] of fresh) this.#cards.set(told, name)
        return out.block()
    }


    readonly #cards = new Map<string, number>()
}

/** @throws {@link Error} For a payload that does not read as a record. */
function recordIn(payload: Uint8Array, dictionary: Card[]): CortexRecord {
    const input = new Input(payload)
    if(input.byte() === STARTS_DICTIONARY) dictionary.length = 0
    const battle = input.text()
    for(let left = input.short(); left > 0; left--){
        const key = input.text()
        const parts = input.list(input.byte(), () => input.text())
        dictionary.push({ key, parts, features: input.vector() })
    }
    const units = input.list(input.byte(), () => input.vector())
    const cards = input.list(input.short(), () => {
        const card = dictionary[input.long()]
        if(!card) throw new Error("A record names a card never told.")
        return { ...card, token: input.signed() }
    })
    const reserve = input.list(input.short(), () => input.short())
    const shown = input.list(input.short(), () => {
        return { unit: input.byte(), card: input.short(), place: input.byte(), kind: input.byte() }
    })
    const values: number[] = []
    const chains = input.list(input.short(), () => {
        const chain = {
            cards: input.list(input.byte(), () => input.short()),
            usables: input.list(input.byte(), () => input.byte()),
            outlook: input.vector(),
        }
        values.push(input.float())
        return chain
    })
    return { battle, units, reserve, cards, shown, chains, values }
}

/** What was read from bytes: the records, and how many blocks were cut short or spoiled. */
export interface ReadRecords {
    readonly records: CortexRecord[]
    readonly spoiled: number
}

/**
 * The records of the blocks written in some bytes. A block cut short, as a writer stopped midway leaves, is
 * passed over: reading goes on from the next mark. The records of one dictionary share the numbers of their
 * cards.
 */
export function readRecords(bytes: Uint8Array): ReadRecords {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const markAt = (at: number): boolean => {
        return at + HEADER <= bytes.length && view.getUint32(at, true) === RECORD_MARK
    }
    const records: CortexRecord[] = []
    const dictionary: Card[] = []
    let spoiled = 0
    let at = 0
    while(at < bytes.length){
        const end = markAt(at) ? at + HEADER + view.getUint32(at + 4, true) : Infinity
        // A WHOLE BLOCK IS FOLLOWED BY THE NEXT ONE, OR BY LESS THAN A HEADER AT THE END //
        if(end <= bytes.length && (end + HEADER > bytes.length || markAt(end))){
            try {
                records.push(recordIn(bytes.subarray(at + HEADER, end), dictionary))
                at = end
                continue
            }
            catch{
                // Read as a spoiled block.
            }
        }
        spoiled++
        at++
        while(at < bytes.length && !markAt(at)) at++
    }
    return { records, spoiled }
}
