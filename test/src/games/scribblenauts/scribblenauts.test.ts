import { describe, expect, it } from "vitest"

import { History } from "@game/core-src/games/scribblenauts/browse/History"
import { EVERY_WORD, searchWords } from "@game/core-src/games/scribblenauts/browse/search"
import { Dictionary } from "@game/core-src/games/scribblenauts/data/Dictionary"
import type { DictionaryIndex, Sheet } from "@game/core-src/games/scribblenauts/data/format"
import { linksIn, texturesIn } from "@game/core-src/games/scribblenauts/data/sheets"

const INDEX: DictionaryIndex = {
    names: ["BOG", "SWAMP", "TREE"],
    objectIds: [256, 256, 7],
    fileIds: [13339, 13339, 20],
    categories: [9, 9, 20],
    subcategories: [[1, 2], [1, 2], []],
    triggerNames: ["OnUsed"],
    triggers: [[0], [0], []],
    actionNames: ["Wait"],
    actions: [[], [], [0]],
    wordIds: [1, 2, -1],
    unknown2: [0, 0, -1],
    unknown3: [0, 0, -1],
}

const SHEET: Sheet = {
    fileId: 13339,
    sections: [{
        title: "Frames", id: "frames", items: [
            ["Texture", "5990", "image"],
            { title: "Child", id: "child", items: [["Emit object", "TREE", "link"], ["Texture", "5990", "image"]] },
        ],
    }],
}

function reader(reads: string[]){
    return async (path: string) => {
        reads.push(path)
        const content = path === "index.json" ? INDEX : path === "manifest.json" ? { words: 3 } : SHEET
        return new TextEncoder().encode(JSON.stringify(content))
    }
}

describe("Dictionary", () => {
    it("asking a sheet twice → reads its file once", async () => {
        const reads: string[] = []
        const dictionary = await Dictionary.open(reader(reads))
        await Promise.all([dictionary.sheet(13339), dictionary.sheet(13339)])
        await dictionary.sheet(13339)
        expect(reads.filter(path => path.startsWith("sheets/"))).toEqual(["sheets/13339.json"])
    })

    it("opening → reads only the manifest and the index", async () => {
        const reads: string[] = []
        await Dictionary.open(reader(reads))
        expect(reads.sort()).toEqual(["index.json", "manifest.json"])
    })

    it("words of a same file → are each other's synonyms", async () => {
        const dictionary = await Dictionary.open(reader([]))
        expect(dictionary.wordsOfFile(13339)).toEqual([0, 1])
        expect(dictionary.positionOf("SWAMP")).toBe(1)
        expect(dictionary.positionOf("NOPE")).toBeNull()
    })
})

describe("searchWords", () => {
    it("a prefix → takes only the names that start with it, in any case", () => {
        expect(searchWords(INDEX, { ...EVERY_WORD, text: "sw" })).toEqual([1])
    })

    it("contains → takes the names holding the text anywhere", () => {
        expect(searchWords(INDEX, { ...EVERY_WORD, text: "ree", match: "contains" })).toEqual([2])
    })

    it("a category and a trigger → both must hold", () => {
        expect(searchWords(INDEX, { ...EVERY_WORD, category: 9, trigger: "OnUsed" })).toEqual([0, 1])
        expect(searchWords(INDEX, { ...EVERY_WORD, category: 20, trigger: "OnUsed" })).toEqual([])
    })

    it("a trigger no object has → takes no word", () => {
        expect(searchWords(INDEX, { ...EVERY_WORD, trigger: "Missing" })).toEqual([])
    })
})

describe("sheets", () => {
    it("links and textures → each once, at any depth", () => {
        expect(linksIn(SHEET)).toEqual(["TREE"])
        expect(texturesIn(SHEET)).toEqual([5990])
    })
})

describe("History", () => {
    it("going somewhere after going back → forgets what lay forward", () => {
        const history = new History()
        history.go(1)
        history.go(2)
        history.back()
        history.go(3)
        expect(history.canGoForward).toBe(false)
        expect(history.back()).toBe(1)
    })
})
