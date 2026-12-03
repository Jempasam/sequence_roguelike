import type { DictionaryIndex } from "../data/format"

/** What a search asks of the words: all of it must hold. */
export interface WordQuery {
    /** The text looked for in the names, none to take every name. */
    readonly text: string

    /** Does the text start the name, or lie anywhere in it? */
    readonly match: "prefix"|"contains"

    /** The category the word has, none for any. */
    readonly category: number|null

    /** The name of a trigger the object has, none for any. */
    readonly trigger: string|null

    /** The name of an action the object has, none for any. */
    readonly action: string|null
}

/** The query that takes every word. */
export const EVERY_WORD: WordQuery = { text: "", match: "prefix", category: null, trigger: null, action: null }

/** The positions of the words a query takes, in the order of the index. */
export function searchWords(index: DictionaryIndex, query: WordQuery): number[] {
    const text = query.text.trim().toUpperCase()
    const trigger = query.trigger === null ? -1 : index.triggerNames.indexOf(query.trigger)
    const action = query.action === null ? -1 : index.actionNames.indexOf(query.action)
    // A trigger or an action no object has takes no word.
    if((query.trigger !== null && trigger < 0) || (query.action !== null && action < 0)) return []
    const found: number[] = []
    for(const [position, name] of index.names.entries()){
        if(text !== ""){
            const at = name.indexOf(text)
            if(query.match === "prefix" ? at !== 0 : at < 0) continue
        }
        if(query.category !== null && index.categories[position] !== query.category) continue
        if(trigger >= 0 && !index.triggers[position].includes(trigger)) continue
        if(action >= 0 && !index.actions[position].includes(action)) continue
        found.push(position)
    }
    return found
}

/** The categories the words have, each once, in increasing order. */
export function categoriesOf(index: DictionaryIndex): number[] {
    return [...new Set(index.categories)].sort((a, b) => a - b)
}
