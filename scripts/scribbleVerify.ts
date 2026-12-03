// Proves that the light dictionary holds everything of the HTML export it was made from. It reads the source
// again with its own, generic reader (not the grammar of the extraction): every page is cut into the ordered
// list of what it says (titles, anchors, labels, values, the depth of each), what is left of the page once
// that is taken out must be only its fixed skeleton, and the list is compared, in order, to the one the light
// folder gives back. Lists, textures and counts are compared too.
//   npm run scribble:verify -- <source docs/objgen-en folder> <light folder>

import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"

import { FORMAT_VERSION, INDEX_PATH, MANIFEST_PATH, sheetPath, texturePath } from "../core/src/games/scribblenauts/data/format.ts"
import type { DictionaryIndex, Manifest, Sheet, SheetGroup, SheetRow } from "../core/src/games/scribblenauts/data/format.ts"

const [sourceArgument, lightArgument] = process.argv.slice(2)
if(!sourceArgument || !lightArgument) fail("Usage: npm run scribble:verify -- <objgen-en folder> <light folder>")
const SOURCE = resolve(sourceArgument)
const LIGHT = resolve(lightArgument)

let checked = 0
const problems: string[] = []
const problem = (text: string): void => {
    problems.push(text)
    if(problems.length >= 20) report()
}

function read(path: string): string {
    return readFileSync(path).toString("latin1")
}

function json<T>(path: string): T {
    return JSON.parse(readFileSync(join(LIGHT, path), "utf8")) as T
}

// COUNTS //

const manifest = json<Manifest>(MANIFEST_PATH)
const index = json<DictionaryIndex>(INDEX_PATH)
if(manifest.version !== FORMAT_VERSION) problem(`manifest: version ${manifest.version}.`)
const sourceFiles = readdirSync(SOURCE)
const pages = sourceFiles.filter(file => file.endsWith(".html") && file !== "index.html")
const pictures = sourceFiles.filter(file => file.endsWith(".png"))
const others = sourceFiles.filter(file => !file.endsWith(".html") && !file.endsWith(".png"))
if(others.join("|") !== "search.js") problem(`the source holds files not accounted for: ${others.join(", ")}.`)
if(manifest.pages !== pages.length) problem(`manifest: ${manifest.pages} pages, the source has ${pages.length}.`)
if(manifest.textures !== pictures.length) problem(`manifest: ${manifest.textures} textures, the source has ${pictures.length}.`)
if(manifest.words !== index.names.length) problem(`manifest: ${manifest.words} words, the index has ${index.names.length}.`)
const columns = [
    index.objectIds, index.fileIds, index.categories, index.subcategories, index.triggers, index.actions,
    index.wordIds, index.unknown2, index.unknown3,
]
for(const column of columns) if(column.length !== index.names.length) problem("the index has columns of different lengths.")

// LIST //

const listHtml = read(join(SOURCE, "index.html"))
const listed = listHtml.split(`<li class="list-group-item"`).slice(1)
if(listed.length !== index.names.length) problem(`the list has ${listed.length} entries, the index ${index.names.length}.`)
for(const [position, name] of index.names.entries()){
    const regenerated = ` data-name="${name}" data-id="${index.objectIds[position]}" data-fileid="${index.fileIds[position]}"`
        + ` data-category="${index.categories[position]}" data-subcategories="${index.subcategories[position].join(",")}"`
        + ` data-triggers="${index.triggers[position].map(at => index.triggerNames[at]).join(",")}"`
        + ` data-actions="${index.actions[position].map(at => index.actionNames[at]).join(",")}">\n`
        + `<a class="text-primary text-decoration-none" role="button" href="${name}.html">${name}</a>\n</li>`
    // What follows an entry up to the next one is only blank, but for the last one.
    const original = listed[position]
    if(!original.startsWith(regenerated) || (position < listed.length - 1 && original.slice(regenerated.length).trim() !== "")){
        problem(`the list entry ${name} is not what the index gives back: ${original.slice(0, 400)}`)
    }
    checked++
}
const duplicated = index.names.length - new Set(index.names).size
if(duplicated > 0) problem(`${duplicated} names are twice in the index.`)

// PAGES //

type Fact = readonly [kind: string, text: string, depth: number]

/** What a page is made of besides what it says, taken out most specific first. */
const SKELETON = [
    /<p class="mb-0" style="white-space: nowrap;">[^<]*?: <\/p>/g,
    /<div class="form-control">[\s\S]*?<\/div>/g,
    /<h4>[^<]*<\/h4>/g,
    /<a class="text-primary text-decoration-none" data-bs-toggle="collapse" href="#[^"]*" role="button">/g,
    /<div class="collapse" id="[^"]*">/g,
    /<div class="d-flex pt-2 ps-3" style="gap: 10px; align-items: center;">/g,
    /<div class="card card-body">/g,
    /<section class="container mt-3">/g,
    /<\/section>/g,
    /<p>/g,
    /<\/p>/g,
    /<\/a>/g,
    /<\/div>/g,
]
const TOKENS = new RegExp(
    [
        String.raw`(<section class="container mt-3">)`,
        String.raw`(<\/section>)`,
        String.raw`<a class="text-primary text-decoration-none" data-bs-toggle="collapse" href="#([^"]*)" role="button">`,
        String.raw`<h4>([^<]*)<\/h4>`,
        String.raw`<div class="collapse" id="([^"]*)">`,
        String.raw`<p class="mb-0" style="white-space: nowrap;">([^<]*?): <\/p>`,
        String.raw`<div class="form-control">([\s\S]*?)<\/div>`,
    ].join("|"),
    "g",
)

/** What the main part of a page says, in order, with the depth of the sections it is in. */
function factsOfPage(html: string, path: string): Fact[] {
    const start = html.indexOf("<main>")
    const end = html.indexOf("</main>")
    const main = html.slice(start + "<main>".length, end)
    let rest = main
    for(const part of SKELETON) rest = rest.replace(part, "")
    if(rest.trim() !== "") problem(`${path}: the page holds more than the fixed skeleton: ${rest.trim().slice(0, 200)}`)
    const facts: Fact[] = []
    let depth = 0
    for(const match of main.matchAll(TOKENS)){
        if(match[1] !== undefined) depth++
        else if(match[2] !== undefined) depth--
        else if(match[3] !== undefined) facts.push(["anchor", match[3], depth])
        else if(match[4] !== undefined) facts.push(["title", match[4], depth])
        else if(match[5] !== undefined) facts.push(["id", match[5], depth])
        else if(match[6] !== undefined) facts.push(["label", match[6], depth])
        else facts.push(["value", match[7], depth])
    }
    return facts
}

/** The text a row of the light folder stands for in the source. */
function valueOf(row: SheetRow): string {
    if(row[2] === "link") return `<a class="text-primary text-decoration-none" role="button" href="${row[1]}.html">${row[1]}</a>\n`
    if(row[2] === "image") return `<img src="${row[1]}.png" alt="Image file ID ${row[1]}">`
    return row[1]
}

/** The same facts, from the light folder: the dictionary group, which is of the word, then the sheet. */
function factsOfLight(position: number, sheet: Sheet): Fact[] {
    const facts: Fact[] = []
    const dictionary: SheetRow[] = [
        ["File ID", String(index.fileIds[position])],
        ["Word ID", String(index.wordIds[position])],
        ["Unk2", String(index.unknown2[position])],
        ["Unk3", String(index.unknown3[position])],
    ]
    facts.push(["anchor", "dict", 1], ["title", "Dictionary", 1], ["id", "dict", 1])
    for(const row of dictionary) facts.push(["label", row[0], 1], ["value", row[1], 1])
    const walk = (group: SheetGroup, depth: number): void => {
        facts.push(["anchor", group.id, depth], ["title", group.title, depth], ["id", group.id, depth])
        for(const item of group.items){
            if(Array.isArray(item)){
                const row = item as SheetRow
                facts.push(["label", row[0], depth], ["value", valueOf(row), depth])
            } else {
                walk(item as SheetGroup, depth + 1)
            }
        }
    }
    for(const section of sheet.sections) walk(section, 1)
    return facts
}

const sheets = new Map<number, Sheet>()
let pagesChecked = 0
for(const [position, name] of index.names.entries()){
    const path = join(SOURCE, `${name}.html`)
    const hasPage = existsSync(path)
    if((index.wordIds[position] >= 0) !== hasPage){
        problem(`${name}: the index ${index.wordIds[position] >= 0 ? "has" : "lacks"} a dictionary entry, the source ${hasPage ? "has" : "lacks"} a page.`)
    }
    let sheet = sheets.get(index.fileIds[position])
    if(!sheet){
        const file = sheetPath(index.fileIds[position])
        if(!existsSync(join(LIGHT, file))){
            problem(`${name}: no sheet ${file}.`)
            continue
        }
        sheet = json<Sheet>(file)
        sheets.set(index.fileIds[position], sheet)
    }
    if(!hasPage) continue
    const html = read(path)
    if(!html.includes(`<title>Object: ${name}</title>`) || !html.includes(`<h1>${name}</h1>`)) problem(`${name}: its page is of another name.`)
    const wanted = factsOfPage(html, path)
    const given = factsOfLight(position, sheet)
    if(wanted.length !== given.length) problem(`${name}: ${wanted.length} facts in the page, ${given.length} in the light folder.`)
    else for(const [at, fact] of wanted.entries()){
        const other = given[at]
        if(fact[0] !== other[0] || fact[1] !== other[1] || fact[2] !== other[2]){
            problem(`${name}: fact ${at} differs: ${JSON.stringify(fact)} in the page, ${JSON.stringify(other)} in the light folder.`)
            break
        }
    }
    checked += wanted.length
    pagesChecked++
}
if(pagesChecked !== pages.length) problem(`${pagesChecked} pages compared, the source has ${pages.length}.`)

// SHEETS AND TEXTURES //

const lightSheets = existsSync(join(LIGHT, "sheets")) ? readdirSync(join(LIGHT, "sheets")) : []
if(lightSheets.length !== sheets.size || manifest.sheets !== sheets.size){
    problem(`${lightSheets.length} sheet files, ${sheets.size} file ids, ${manifest.sheets} in the manifest.`)
}
const hash = (path: string): string => createHash("md5").update(readFileSync(path)).digest("hex")
for(const picture of pictures){
    const id = Number(picture.replace(".png", ""))
    const light = join(LIGHT, texturePath(id))
    if(!existsSync(light)) problem(`${picture}: not in the light folder.`)
    else if(hash(join(SOURCE, picture)) !== hash(light)) problem(`${picture}: not the same bytes in the light folder.`)
    checked++
}
const lightTextures = readdirSync(join(LIGHT, "textures"))
if(lightTextures.length !== pictures.length) problem(`${lightTextures.length} textures in the light folder, ${pictures.length} in the source.`)

report()

function report(): never {
    if(problems.length > 0){
        console.error(problems.map(text => `  ${text}`).join("\n"))
        console.error(`NOT COMPLETE: ${problems.length} problems (the first ones).`)
        process.exit(1)
    }
    console.log(`Complete: 0 differences over ${checked} checks (${index.names.length} words, ${pagesChecked} pages, ${sheets.size} sheets, ${pictures.length} textures).`)
    process.exit(0)
}

function fail(message: string): never {
    console.error(message)
    process.exit(1)
}
