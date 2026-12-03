/**
 * The files of the light dictionary, as the extraction writes them and the game reads them. Nothing is
 * imported here, so a script run by node reads it as it is.
 *
 * The folder holds `manifest.json`, `index.json`, one `sheets/<fileId>.json` per object and one
 * `textures/<id>.png` per picture. Every text is kept exactly as the source gave it: its bytes read as
 * Latin-1, no entity decoded, so no name is changed by the conversion.
 */

/** The version of the format, raised with each change that makes an older folder unreadable. */
export const FORMAT_VERSION = 1

/** The path of the manifest, the first file of the folder. */
export const MANIFEST_PATH = "manifest.json"

/** The path of the index of every word. */
export const INDEX_PATH = "index.json"

/** The path of the sheet of the object a file id names. */
export function sheetPath(fileId: number): string {
    return `sheets/${fileId}.json`
}

/** The path of the picture a texture id names. */
export function texturePath(textureId: number): string {
    return `textures/${textureId}.png`
}

/** What a value of a row points at, when it is not a plain text. */
export type SheetValueKind = "link"|"image"

/**
 * A labelled value: `[label, text]`, or `[label, text, kind]` when the text is the name of the word a
 * link goes to (`"link"`) or the id of a texture (`"image"`).
 */
export type SheetRow = readonly [label: string, text: string, kind?: SheetValueKind]

/** A part of a sheet that holds rows and other groups, in the order the source gives them. */
export interface SheetGroup {
    /** What the source titles it: "Header", "Trigger 0: OnUsed", "Frame 0: Image"... */
    readonly title: string

    /** The anchor of the group in the source page, unique in its sheet. */
    readonly id: string

    readonly items: readonly SheetItem[]
}

/** A row or a group. A row is an array, a group an object. */
export type SheetItem = SheetRow|SheetGroup

/**
 * Everything an object holds, but what is of a word and not of the object: that is in the index. Words that
 * share a file id share their sheet, which the extraction checks.
 */
export interface Sheet {
    readonly fileId: number

    /** The groups of the page but its dictionary one, in the order of the page. */
    readonly sections: readonly SheetGroup[]
}

/**
 * The words, one per column so that the file is small and a column is read without the others. The same
 * position in each column is the same word, in the order of the source list.
 */
export interface DictionaryIndex {
    /** The name of each word, as the source lists it. */
    readonly names: readonly string[]

    /** The "Object ID" each word has. */
    readonly objectIds: readonly number[]

    /** The file id of the object each word means: its sheet. */
    readonly fileIds: readonly number[]

    /** The category the source list gives, as a number. */
    readonly categories: readonly number[]

    /** The subcategories the source list gives. */
    readonly subcategories: readonly (readonly number[])[]

    /** The names a trigger is among: `triggers` refers to them by position. */
    readonly triggerNames: readonly string[]

    /** The triggers of the object of each word, as positions in `triggerNames`. */
    readonly triggers: readonly (readonly number[])[]

    readonly actionNames: readonly string[]

    /** The actions of the object of each word, as positions in `actionNames`. */
    readonly actions: readonly (readonly number[])[]

    /** The "Word ID" of the dictionary entry of each word, -1 when the source has no page for it. */
    readonly wordIds: readonly number[]

    /** The "Unk2" of the dictionary entry of each word, -1 when the source has no page for it. */
    readonly unknown2: readonly number[]

    /** The "Unk3" of the dictionary entry of each word, -1 when the source has no page for it. */
    readonly unknown3: readonly number[]
}

/** What the extraction counted, so a reader knows what the folder must hold. */
export interface Manifest {
    readonly version: number
    readonly language: string
    readonly words: number
    readonly pages: number
    readonly sheets: number
    readonly textures: number
}
