import type { Card } from "../card/Card"
import type { Item } from "../item/Item"
import type { StatusType } from "../status/Status"
import type { Usable } from "../usable/Usable"

import { REACH_STATS } from "./CardSheet"
import type { CardSheet, ReachStats } from "./CardSheet"
import type { Subject } from "./Subject"
import { BlockSubject } from "./subs/card/BlockSubject"
import { measureBlock } from "./subs/card/measureBlock"
import type { ItemSheet } from "./subs/item/ItemSheet"
import { ItemSubject } from "./subs/item/ItemSubject"
import { measureItem } from "./subs/item/measureItem"
import { measureStatus } from "./subs/status/measureStatus"
import type { StatusSheet } from "./subs/status/StatusSheet"
import { measureUsable } from "./subs/usable/measureUsable"
import { UsableSubject } from "./subs/usable/UsableSubject"

/** What tells the sheets of the same thing measured with other stats apart, nothing with none. */
function statsKey(stats: ReachStats): string {
    return REACH_STATS.filter(name => stats[name] !== undefined).map(name => `@${name}=${stats[name]}`).join("")
}

/** The value of a key in a map, made and kept the first time it is asked. */
function kept<K, V>(map: Map<K, V>, key: K, make: () => V): V {
    let found = map.get(key)
    if(found === undefined){
        found = make()
        map.set(key, found)
    }
    return found
}

/**
 * The consequences measured so far, in memory: each subject is measured the first time it is asked, then
 * kept. One is shared by every AI ({@link CONSEQUENCES}).
 */
export class ConsequenceStore {

    /** The sheet of a block, a whole tree of cards in its order, played by a unit of some stats. */
    public block(cards: readonly Card[], stats: ReachStats = {}): CardSheet {
        return this.#sheet(new BlockSubject(cards), stats, () => measureBlock(cards, stats))
    }

    public usable(usable: Usable, stats: ReachStats = {}): CardSheet {
        return this.#sheet(new UsableSubject(usable), stats, () => measureUsable(usable, stats))
    }

    /** The sheet of a kind of status: one for each kind, compared by reference. */
    public status(type: StatusType): StatusSheet {
        return kept(this.#statuses, type, () => measureStatus(type))
    }

    public item(item: Item, stats: ReachStats = {}): ItemSheet {
        const key = `${new ItemSubject(item).key()}${statsKey(stats)}`
        return kept(this.#items, key, () => measureItem(item, stats))
    }

    /** How many sheets it measured. */
    public get measured(): number {
        return this.#sheets.size + this.#statuses.size + this.#items.size
    }


    readonly #sheets = new Map<string, CardSheet>()
    readonly #statuses = new Map<StatusType, StatusSheet>()
    readonly #items = new Map<string, ItemSheet>()

    #sheet(subject: Subject, stats: ReachStats, measure: () => CardSheet): CardSheet {
        return kept(this.#sheets, `${subject.key()}${statsKey(stats)}`, measure)
    }
}

/** The consequences every AI reads. */
export const CONSEQUENCES = new ConsequenceStore()
