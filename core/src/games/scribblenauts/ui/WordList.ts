import { Box, Button, Label, Scroll } from "../../../engine/ui"
import type { Theme } from "../../../engine/ui"

/** The height of a row, in virtual pixels. */
export const ROW_HEIGHT = 10

/** How many rows are kept beyond those the viewport shows, so a quick scroll shows no gap. */
const SPARE_ROWS = 2

/**
 * A long list of words that holds a few buttons only: the viewport scrolls over a column as tall as the whole
 * list, whose rows beyond the ones shown are two empty spacers, and the buttons in between are given the
 * words in view each time it scrolls. A list of tens of thousands of words costs what a screenful does.
 */
export class WordList {


    /** What scrolls the list: it takes whatever room its parent gives it. */
    public readonly scroll: Scroll

    /** What hears that a word was clicked, with its position. */
    public onPick: ((position: number) => void)|null = null

    constructor(
        private readonly theme: Theme,

        /** What a word is shown as, from its position. */
        private readonly labelOf: (position: number) => string,
    ){
        this.scroll = new Scroll(theme, { width: 40, height: 40 })
        this.scroll.content = this.#column
        this.#column.add(this.#before)
        this.#column.add(this.#after)
        this.scroll.onScrolled = () => this.#fill()
    }


    /** The positions shown, in order. Setting them scrolls back to the top. */
    public get positions(): readonly number[] { return this.#positions }

    public set positions(positions: readonly number[]){
        this.#positions = positions
        this.scroll.offset = 0
        this.#fill()
    }

    /** The position marked as chosen, none for none. */
    public get selected(): number|null { return this.#selected }

    public set selected(position: number|null){
        if(position === this.#selected) return
        this.#selected = position
        this.#fill()
    }

    /** Make the list that high and that wide, in virtual pixels. */
    public resize(width: number, height: number): void {
        this.scroll.resize(width, height)
        const wanted = Math.ceil(height / ROW_HEIGHT) + SPARE_ROWS
        while(this.#rows.length < wanted) this.#addRow()
        const rowWidth = Math.max(1, width - this.theme.scrollbar.width)
        for(const row of this.#rows) row.button.fixedSize = { width: rowWidth, height: ROW_HEIGHT }
        this.#fill()
    }

    /** Scroll so that a word is in view, if the list shows it. */
    public reveal(position: number): void {
        const at = this.#positions.indexOf(position)
        if(at < 0) return
        const top = at * ROW_HEIGHT
        const view = this.scroll.bounds.height
        if(top < this.scroll.offset) this.scroll.offset = top
        else if(top + ROW_HEIGHT > this.scroll.offset + view) this.scroll.offset = top + ROW_HEIGHT - view
    }


    #addRow(): void {
        const label = new Label(this.theme, "", { align: "start" })
        const button = new Button(this.theme, label)
        const row = { button, label, position: -1 }
        button.onActivate = () => {
            if(row.position >= 0) this.onPick?.(row.position)
        }
        // Between the two spacers.
        this.#column.remove(this.#after)
        this.#column.add(button)
        this.#column.add(this.#after)
        this.#rows.push(row)
    }

    /** Give the rows the words in view, and the spacers the height of the words out of view. */
    #fill(): void {
        const total = this.#positions.length
        const first = Math.max(0, Math.min(total, Math.floor(this.scroll.offset / ROW_HEIGHT)))
        const shown = Math.min(this.#rows.length, total - first)
        this.#before.fixedSize = { width: 1, height: first * ROW_HEIGHT }
        this.#after.fixedSize = { width: 1, height: Math.max(0, total - first - shown) * ROW_HEIGHT }
        for(const [at, row] of this.#rows.entries()){
            const index = first + at
            row.button.visible = at < shown
            if(at >= shown){
                row.position = -1
                continue
            }
            const position = this.#positions[index]
            row.position = position
            row.label.text = this.labelOf(position)
            row.button.enabled = position !== this.#selected
        }
    }


    #positions: readonly number[] = []
    #selected: number|null = null
    readonly #column = new Box("column", { gap: 0, align: "stretch" })
    readonly #before = new Box("column")
    readonly #after = new Box("column")
    readonly #rows: { button: Button, label: Label, position: number }[] = []
}
