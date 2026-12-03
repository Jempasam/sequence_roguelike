// Turns the HTML export of the English object dictionary of Super Scribblenauts into the light folder the
// Scribblenauts game reads (format: core/src/games/scribblenauts/data/format.ts). Nothing of the source is
// copied into the repository, and nothing of it is left out: a page that does not have the exact shape the
// reader expects is an error, never a skipped part.
//   npm run scribble:extract -- <source docs/objgen-en folder> <light folder to write>
// Then npm run scribble:verify -- <source> <light folder> proves the light folder holds everything.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"

import { FORMAT_VERSION, INDEX_PATH, MANIFEST_PATH, sheetPath, texturePath } from "../core/src/games/scribblenauts/data/format.ts"
import type { DictionaryIndex, Manifest, Sheet, SheetGroup, SheetItem, SheetRow } from "../core/src/games/scribblenauts/data/format.ts"

const [sourceArgument, outputArgument] = process.argv.slice(2)
if(!sourceArgument || !outputArgument) fail("Usage: npm run scribble:extract -- <objgen-en folder> <light folder>")
const SOURCE = resolve(sourceArgument)
const OUTPUT = resolve(outputArgument)
if(!existsSync(join(SOURCE, "index.html"))) fail(`${SOURCE} has no index.html: give the objgen-en folder.`)

// READING //

/** Read as Latin-1 so that every byte of the source is a character, whatever the game put in a name. */
function read(path: string): string {
    return readFileSync(path).toString("latin1")
}

const ENTRY = new RegExp(
    String.raw`<li class="list-group-item" data-name="([^"]*)" data-id="(\d+)" data-fileid="(\d+)"`
    + String.raw` data-category="(\d+)" data-subcategories="([\d,]*)" data-triggers="([^"]*)" data-actions="([^"]*)">`
    + String.raw`\n<a class="text-primary text-decoration-none" role="button" href="([^"]*)\.html">([^<]*)</a>\n</li>`,
    "y",
)

interface Entry {
    readonly name: string
    readonly objectId: number
    readonly fileId: number
    readonly category: number
    readonly subcategories: readonly number[]
    readonly triggers: readonly string[]
    readonly actions: readonly string[]
}

/** The words of the list page, in its order. */
function readEntries(): Entry[] {
    const html = read(join(SOURCE, "index.html"))
    const declared = (html.match(/<li class="list-group-item"/g) ?? []).length
    const start = html.indexOf(`<ul id="entry_list" class="list-group">`)
    if(start < 0) fail("index.html has no entry_list.")
    const entries: Entry[] = []
    let position = start
    for(;;){
        const next = html.indexOf(`<li class="list-group-item"`, position)
        if(next < 0) break
        ENTRY.lastIndex = next
        const match = ENTRY.exec(html)
        if(!match) fail(`index.html: an entry has not the expected shape at ${next}: ${html.slice(next, next + 300)}`)
        const [whole, name, objectId, fileId, category, subcategories, triggers, actions, href, text] = match
        if(href !== name || text !== name) fail(`index.html: the name ${name} is not its link (${href}, ${text}).`)
        entries.push({
            name,
            objectId: Number(objectId),
            fileId: Number(fileId),
            category: Number(category),
            subcategories: subcategories === "" ? [] : subcategories.split(",").map(Number),
            triggers: triggers === "" ? [] : triggers.split(","),
            actions: actions === "" ? [] : actions.split(","),
        })
        position = next + whole.length
    }
    if(entries.length !== declared) fail(`index.html: ${declared} entries, ${entries.length} read.`)
    return entries
}

const SECTION_OPEN = new RegExp(
    String.raw`\s*<section class="container mt-3">\s*<p>\s*<a class="text-primary text-decoration-none" data-bs-toggle="collapse" href="#([^"]*)" role="button">`
    + String.raw`\s*<h4>([^<]*)</h4>\s*</a>\s*</p>\s*<div class="collapse" id="([^"]*)">\s*<div class="card card-body">`,
    "y",
)
const SECTION_CLOSE = /\s*<\/div>\s*<\/div>\s*<\/section>/y
const ROW = new RegExp(
    String.raw`\s*<div class="d-flex pt-2 ps-3" style="gap: 10px; align-items: center;">\s*<p class="mb-0" style="white-space: nowrap;">([^<]*?): </p>`
    + String.raw`\s*<div class="form-control">([\s\S]*?)</div>\s*</div>`,
    "y",
)
const LINK = new RegExp(
    String.raw`^<a class="text-primary text-decoration-none" role="button" href="([^"]*)\.html">([^<]*)</a>\n$`,
)
const IMAGE = /^<img src="(\d+)\.png" alt="Image file ID (\d+)">$/

/** The pages whose last groups are closed by the end of their main part, not by a tag. */
const unclosed = new Set<string>()

/** Read one thing at the cursor, or nothing. */
function take(pattern: RegExp, text: string, position: number): RegExpExecArray|null {
    pattern.lastIndex = position
    return pattern.exec(text)
}

/** What a page holds, read to the end of its main part. */
function readPage(path: string, name: string): SheetGroup[] {
    const html = read(path)
    const title = /<title>Object: ([^<]*)<\/title>/.exec(html)
    const heading = /<h1>([^<]*)<\/h1>/.exec(html)
    if(title?.[1] !== name || heading?.[1] !== name) fail(`${path}: the page is not the one of ${name}.`)
    const mainStart = html.indexOf("<main>")
    const mainEnd = html.indexOf("</main>")
    if(mainStart < 0 || mainEnd < mainStart) fail(`${path}: no main part.`)
    const main = html.slice(mainStart + "<main>".length, mainEnd)
    const cursor = { position: 0 }
    const sections: SheetGroup[] = []
    for(;;){
        const group = readGroup(main, cursor, path)
        if(!group) break
        sections.push(group)
    }
    if(main.slice(cursor.position).trim() !== "") fail(`${path}: unread text: ${main.slice(cursor.position, cursor.position + 200)}`)
    return sections
}

function readGroup(text: string, cursor: { position: number }, path: string): SheetGroup|null {
    const open = take(SECTION_OPEN, text, cursor.position)
    if(!open) return null
    const [whole, href, title, id] = open
    if(href !== id) fail(`${path}: the anchor ${href} of ${title} is not its id ${id}.`)
    cursor.position += whole.length
    const items: SheetItem[] = []
    for(;;){
        const row = take(ROW, text, cursor.position)
        if(row){
            cursor.position += row[0].length
            items.push(rowOf(row[1], row[2], path))
            continue
        }
        const group = readGroup(text, cursor, path)
        if(group){
            items.push(group)
            continue
        }
        break
    }
    const close = take(SECTION_CLOSE, text, cursor.position)
    if(close){
        cursor.position += close[0].length
        return { title, id, items }
    }
    // Some pages lack a closing tag, so that what follows is inside the group, as a browser reads them. The
    // groups still open at the end of the main part are then closed by it.
    if(text.slice(cursor.position).trim() !== "") fail(`${path}: the group ${title} does not end where expected: ${text.slice(cursor.position, cursor.position + 300)}`)
    unclosed.add(path)
    return { title, id, items }
}

function rowOf(label: string, value: string, path: string): SheetRow {
    const link = LINK.exec(value)
    if(link){
        if(link[1] !== link[2]) fail(`${path}: the link ${link[1]} is shown as ${link[2]}.`)
        return [label, link[1], "link"]
    }
    const image = IMAGE.exec(value)
    if(image){
        if(image[1] !== image[2]) fail(`${path}: the image ${image[1]} is named ${image[2]}.`)
        return [label, image[1], "image"]
    }
    if(/[<>]/.test(value) || /&\w+;|&#\d+;/.test(value)) fail(`${path}: the value of ${label} is not a text: ${value.slice(0, 200)}`)
    return [label, value]
}

// WRITING //

function write(path: string, content: unknown): void {
    const file = join(OUTPUT, path)
    mkdirSync(join(file, ".."), { recursive: true })
    writeFileSync(file, JSON.stringify(content))
}

/** The number a row of the dictionary part holds. */
function numberOf(section: SheetGroup, label: string, path: string): number {
    const row = section.items.find(item => Array.isArray(item) && item[0] === label) as SheetRow|undefined
    if(!row || row[2] !== undefined || !/^\d+$/.test(row[1])) fail(`${path}: no number for ${label} in the dictionary part.`)
    return Number(row[1])
}

const entries = readEntries()
console.log(`${entries.length} words read from the list.`)

const triggerNames: string[] = []
const actionNames: string[] = []
const positionIn = (names: string[], name: string): number => {
    const known = names.indexOf(name)
    if(known >= 0) return known
    names.push(name)
    return names.length - 1
}

const wordIds: number[] = []
const unknown2: number[] = []
const unknown3: number[] = []
const sheetOf = new Map<number, string>()
let pages = 0
for(const [position, entry] of entries.entries()){
    const path = join(SOURCE, `${entry.name}.html`)
    if(!existsSync(path)){
        wordIds.push(-1)
        unknown2.push(-1)
        unknown3.push(-1)
        continue
    }
    pages++
    const sections = readPage(path, entry.name)
    const [dictionary, ...rest] = sections
    if(!dictionary || dictionary.title !== "Dictionary" || dictionary.items.length !== 4) fail(`${path}: no dictionary part.`)
    const labels = dictionary.items.map(item => (item as SheetRow)[0]).join("|")
    if(labels !== "File ID|Word ID|Unk2|Unk3") fail(`${path}: the dictionary part holds ${labels}.`)
    if(numberOf(dictionary, "File ID", path) !== entry.fileId) fail(`${path}: its file id is not the one of the list.`)
    wordIds.push(numberOf(dictionary, "Word ID", path))
    unknown2.push(numberOf(dictionary, "Unk2", path))
    unknown3.push(numberOf(dictionary, "Unk3", path))
    const sheet: Sheet = { fileId: entry.fileId, sections: rest }
    const json = JSON.stringify(sheet)
    const known = sheetOf.get(entry.fileId)
    if(known === undefined){
        sheetOf.set(entry.fileId, json)
        write(sheetPath(entry.fileId), sheet)
    } else if(known !== json){
        fail(`${path}: its sheet differs from the one of another word with the file id ${entry.fileId}.`)
    }
    if(position % 4000 === 0) console.log(`  ${position} words`)
}
for(const entry of entries){
    if(!sheetOf.has(entry.fileId)) fail(`${entry.name}: no word of the file id ${entry.fileId} has a page.`)
}

const index: DictionaryIndex = {
    names: entries.map(entry => entry.name),
    objectIds: entries.map(entry => entry.objectId),
    fileIds: entries.map(entry => entry.fileId),
    categories: entries.map(entry => entry.category),
    subcategories: entries.map(entry => entry.subcategories),
    triggerNames,
    triggers: entries.map(entry => entry.triggers.map(name => positionIn(triggerNames, name))),
    actionNames,
    actions: entries.map(entry => entry.actions.map(name => positionIn(actionNames, name))),
    wordIds,
    unknown2,
    unknown3,
}
write(INDEX_PATH, index)

let textures = 0
for(const file of readdirSync(SOURCE)){
    const match = /^(\d+)\.png$/.exec(file)
    if(!match) continue
    mkdirSync(join(OUTPUT, "textures"), { recursive: true })
    copyFileSync(join(SOURCE, file), join(OUTPUT, texturePath(Number(match[1]))))
    textures++
}

const manifest: Manifest = {
    version: FORMAT_VERSION, language: "en", words: entries.length, pages, sheets: sheetOf.size, textures,
}
write(MANIFEST_PATH, manifest)
console.log(`Wrote ${OUTPUT}: ${JSON.stringify(manifest)}`)
console.log(`${unclosed.size} pages lack closing tags: their groups are nested as a browser reads them.`)

function fail(message: string): never {
    console.error(message)
    process.exit(1)
}
