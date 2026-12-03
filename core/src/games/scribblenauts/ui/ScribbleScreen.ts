import type { Sprite } from "../../../engine/gpu"
import type { Text } from "../../../semantic"
import { Box, Button, Dropdown, Image, Label, NineSlice, Panel, Paragraph, Scroll, TextInput, Toggle } from "../../../engine/ui"
import type { Component, Layer, Theme, UiRoot } from "../../../engine/ui"
import { History } from "../browse/History"
import { categoriesOf, EVERY_WORD, searchWords } from "../browse/search"
import type { WordQuery } from "../browse/search"
import { categoryName } from "../data/categories"
import type { Dictionary } from "../data/Dictionary"
import type { Sheet } from "../data/format"
import { texturesIn } from "../data/sheets"
import { BACKDROP, CHOSEN_TEXT, DIM_COLOR, DIM_TEXT, LINK_COLOR } from "./scribbleTheme"
import { sheetView } from "./SheetView"
import type { SheetHost } from "./SheetView"
import { TextureShelf } from "./TextureShelf"
import { WordLink } from "./WordLink"
import { WordList } from "./WordList"

/** The space around the screen and between its parts, in virtual pixels. */
const MARGIN = 3

/** The width of the column of the words, in virtual pixels. */
const LIST_WIDTH = 150

/** The most pictures shown above a sheet: an object holds hundreds of them. */
const MAX_PICTURES = 16

/** The titles of the groups of a sheet that are open when it is shown. */
const OPEN_GROUPS: ReadonlySet<string> = new Set(["Header"])

/** The id of the option of a dropdown that does not filter. */
const ANY = ""

/**
 * The explorer of the dictionary: the words in a list one searches and filters, and the sheet of the one
 * chosen, its links to other words clickable, with a history to go back along.
 */
export class ScribbleScreen {


    /** Is the screen shown? */
    public get visible(): boolean { return this.#layer.content.visible }

    public set visible(visible: boolean){
        this.#layer.content.visible = visible
        this.#popups.content.visible = visible
    }

    /** The word shown, none before the first. */
    public get current(): number|null { return this.#history.current }

    /** How many words the search takes now. */
    public get found(): number { return this.#list.positions.length }

    /** The list of the words. */
    public get list(): WordList { return this.#list }

    constructor(
        public readonly theme: Theme,
        public readonly ui: UiRoot,
        public readonly dictionary: Dictionary,
    ){
        this.#layer = ui.addLayer("scribble")
        this.#popups = ui.addLayer("scribble-popup")
        this.#shelf = new TextureShelf(ui.gpu, dictionary)
        this.#host = {
            open: name => this.openName(name),
            sprite: id => this.#shelf.sprite(id),
        }
        const { index } = dictionary
        this.#list = new WordList(theme, position => index.names[position])
        this.#list.onPick = position => this.open(position)
        this.#search = new TextInput(theme, { maxLength: 40 })
        this.#search.onChange = () => this.#research()
        this.#match = new Toggle(theme, "Contient", false)
        this.#match.onChange = () => this.#research()
        this.#category = new Dropdown(theme, this.#popups, [
            { id: ANY, label: "Toutes catégories" },
            ...categoriesOf(index).map(category => ({ id: String(category), label: categoryName(category) })),
        ])
        this.#trigger = new Dropdown(theme, this.#popups, [
            { id: ANY, label: "Tous déclencheurs" },
            ...[...index.triggerNames].sort().map(name => ({ id: name, label: name })),
        ])
        this.#action = new Dropdown(theme, this.#popups, [
            { id: ANY, label: "Toutes actions" },
            ...[...index.actionNames].sort().map(name => ({ id: name, label: name })),
        ])
        for(const dropdown of [this.#category, this.#trigger, this.#action]){
            dropdown.onSelect = () => this.#research()
        }
        this.#count = new Label(theme, "", { color: DIM_TEXT })
        this.#back = new Button(theme, "<")
        this.#back.onActivate = () => this.#move(this.#history.back())
        this.#forward = new Button(theme, ">")
        this.#forward.onActivate = () => this.#move(this.#history.forward())
        this.#title = new Label(theme, "Choisis un mot dans la liste.", { color: CHOSEN_TEXT })
        this.#detail = new Scroll(theme, { width: 40, height: 40 })
        this.#layer.content.visible = false
        this.#popups.content.visible = false
        this.#build()
        this.#research()
    }


    /** Lay the screen out again when the interface changed size. */
    public frame(): void {
        const size = `${this.ui.width}×${this.ui.height}`
        if(size === this.#size) return
        this.#size = size
        this.#layout()
    }

    /** Free what the screen holds on the GPU. */
    public dispose(): void {
        this.#shelf.dispose()
    }

    /** Search again with the field and the filters as they are now. */
    public query(): WordQuery {
        const chosen = (dropdown: Dropdown): string|null => {
            return dropdown.selected === ANY ? null : dropdown.selected
        }
        const category = chosen(this.#category)
        return {
            ...EVERY_WORD,
            text: this.#search.text,
            match: this.#match.value ? "contains" : "prefix",
            category: category === null ? null : Number(category),
            trigger: chosen(this.#trigger),
            action: chosen(this.#action),
        }
    }

    /** Show a word, and keep it in the history. */
    public open(position: number): void {
        this.#history.go(position)
        this.#show(position)
    }

    /** Show the word of this name: a link may name a word the dictionary lacks, which is then said. */
    public openName(name: string): void {
        const position = this.dictionary.positionOf(name)
        if(position === null) this.#title.text = `${name} : mot absent du dictionnaire`
        else this.open(position)
    }

    /** Take the search, and every filter, off. */
    public clearSearch(): void {
        this.#search.text = ""
        this.#match.value = false
        for(const dropdown of [this.#category, this.#trigger, this.#action]) dropdown.selected = ANY
        this.#research()
    }


    /** Put the parts in the layer: sizes are set by {@link ScribbleScreen.frame}. */
    #build(): void {
        const { theme } = this
        const filters = new Box("column", { gap: 1, align: "stretch" })
        filters.add(this.#match)
        filters.add(this.#category)
        filters.add(this.#trigger)
        filters.add(this.#action)
        filters.visible = false
        const toggle = new Button(theme, "Filtres")
        toggle.onActivate = () => {
            filters.visible = !filters.visible
        }
        const clear = new Button(theme, "Effacer")
        clear.onActivate = () => this.clearSearch()
        const tools = new Box("row", { gap: 1, align: "stretch" })
        tools.add(toggle, { grow: 1 })
        tools.add(clear, { grow: 1 })
        const left = new Box("column", { gap: 2, align: "stretch" })
        left.add(new Label(theme, "Dictionnaire", { color: CHOSEN_TEXT }))
        left.add(this.#search)
        left.add(tools)
        left.add(filters)
        left.add(this.#count)
        left.add(this.#list.scroll, { grow: 1 })
        this.#leftPanel = new Panel(theme, { padding: MARGIN })
        this.#leftPanel.content = left
        const bar = new Box("row", { gap: 1, align: "center" })
        bar.add(this.#back)
        bar.add(this.#forward)
        bar.add(this.#title, { grow: 1 })
        const right = new Box("column", { gap: 2, align: "stretch" })
        right.add(bar)
        right.add(this.#detail, { grow: 1 })
        this.#rightPanel = new Panel(theme, { padding: MARGIN })
        this.#rightPanel.content = right
        this.#root = new Box("row", { gap: MARGIN, padding: MARGIN, align: "stretch" })
        this.#root.add(this.#leftPanel)
        this.#root.add(this.#rightPanel, { grow: 1 })
        const content = this.#layer.content
        content.add(new Panel(theme, {
            background: NineSlice.flat(theme.white, BACKDROP), padding: 0, interactive: false,
        }), { x: "stretch", y: "stretch" })
        content.add(this.#root, { x: "start", y: "start" })
    }

    #layout(): void {
        const { ui } = this
        this.#root.fixedSize = { width: ui.width, height: ui.height }
        const inner = ui.height - 2 * MARGIN - 2 * MARGIN
        this.#leftPanel.fixedSize = { width: LIST_WIDTH, height: ui.height - 2 * MARGIN }
        const rightWidth = ui.width - LIST_WIDTH - 3 * MARGIN
        this.#rightPanel.fixedSize = { width: rightWidth, height: ui.height - 2 * MARGIN }
        this.#list.resize(LIST_WIDTH - 2 * MARGIN, Math.max(20, inner - LIST_ABOVE))
        this.#detail.resize(rightWidth - 2 * MARGIN, Math.max(20, inner - DETAIL_ABOVE))
    }

    /** Search again, and show how many words it takes. */
    #research(): void {
        const found = searchWords(this.dictionary.index, this.query())
        this.#list.positions = found
        this.#count.text = `${found.length} / ${this.dictionary.size} mots`
        const current = this.#history.current
        this.#list.selected = current !== null && found.includes(current) ? current : null
    }

    #move(position: number|null): void {
        if(position !== null) this.#show(position)
    }

    /** Show the sheet of a word: at once what the list says of it, then the sheet once it is read. */
    #show(position: number): void {
        const { index } = this.dictionary
        const name = index.names[position]
        this.#title.text = name
        this.#back.enabled = this.#history.canGoBack
        this.#forward.enabled = this.#history.canGoForward
        this.#list.selected = this.#list.positions.includes(position) ? position : null
        this.#list.reveal(position)
        const token = ++this.#token
        const content = new Box("column", { gap: 3, align: "stretch" })
        content.add(this.#factsOf(position))
        content.add(new Label(this.theme, "Chargement…", { color: DIM_TEXT }))
        this.#detail.content = content
        this.#detail.offset = 0
        this.dictionary.sheet(index.fileIds[position]).then(sheet => {
            if(token !== this.#token) return
            this.#detail.content = this.#sheetContent(position, sheet)
            this.#detail.offset = 0
        }, (error: unknown) => {
            if(token !== this.#token) return
            const failed = new Box("column", { gap: 3, align: "stretch" })
            failed.add(this.#factsOf(position))
            failed.add(new Paragraph(this.theme, `Fiche illisible : ${String(error)}`))
            this.#detail.content = failed
        })
    }

    /** What the list of words says of a word: its numbers, its categories, its synonyms. */
    #factsOf(position: number): Component {
        const { index } = this.dictionary
        const fileId = index.fileIds[position]
        const synonyms = this.dictionary.wordsOfFile(fileId).filter(other => other !== position)
        const link = (name: string): Text => {
            return { color: LINK_COLOR, text: { link: new WordLink(name), text: name } }
        }
        const parts: Text[] = [
            { color: DIM_COLOR, text: "Objet " }, String(index.objectIds[position]),
            { color: DIM_COLOR, text: "  Fichier " }, String(fileId),
            { color: DIM_COLOR, text: "  Mot " }, index.wordIds[position] < 0 ? "?" : String(index.wordIds[position]),
            { color: DIM_COLOR, text: "\nCatégorie " }, categoryName(index.categories[position]),
            { color: DIM_COLOR, text: "  Sous-catégories " }, index.subcategories[position].join(", ") || "-",
            { color: DIM_COLOR, text: "\nDéclencheurs " },
            index.triggers[position].map(at => index.triggerNames[at]).join(", ") || "-",
            { color: DIM_COLOR, text: "\nActions " },
            index.actions[position].map(at => index.actionNames[at]).join(", ") || "-",
        ]
        if(synonyms.length > 0){
            parts.push({ color: DIM_COLOR, text: "\nSynonymes " })
            synonyms.forEach((other, at) => {
                if(at > 0) parts.push(", ")
                parts.push(link(index.names[other]))
            })
        }
        const facts = new Paragraph(this.theme, parts)
        facts.onLinkClick = clicked => {
            if(clicked instanceof WordLink) this.openName(clicked.name)
        }
        return facts
    }

    /** The facts of a word, a strip of its pictures, then its sheet. */
    #sheetContent(position: number, sheet: Sheet): Component {
        const content = new Box("column", { gap: 3, align: "stretch" })
        content.add(this.#factsOf(position))
        const pictures = new Box("row", { gap: 2, align: "start" })
        for(const id of texturesIn(sheet).slice(0, MAX_PICTURES)){
            const image = new Image(null)
            this.#shelf.sprite(id).then((sprite: Sprite) => { image.sprite = sprite }, () => {})
            pictures.add(image)
        }
        content.add(pictures)
        content.add(sheetView(this.theme, sheet, this.#host, OPEN_GROUPS))
        return content
    }


    readonly #layer: Layer
    readonly #popups: Layer
    readonly #shelf: TextureShelf
    readonly #host: SheetHost
    readonly #list: WordList
    readonly #search: TextInput
    readonly #match: Toggle
    readonly #category: Dropdown
    readonly #trigger: Dropdown
    readonly #action: Dropdown
    readonly #count: Label
    readonly #back: Button
    readonly #forward: Button
    readonly #title: Label
    readonly #detail: Scroll
    readonly #history = new History()
    #root!: Box
    #leftPanel!: Panel
    #rightPanel!: Panel
    #size = ""
    #token = 0
}

/** The height the column of the list uses above the list itself, in virtual pixels. */
const LIST_ABOVE = 62

/** The height the sheet panel uses above the sheet itself, in virtual pixels. */
const DETAIL_ABOVE = 14
