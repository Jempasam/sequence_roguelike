import type { Painter } from "../../gpu"
import type { Color } from "../../math"

import { Component } from "../Component"
import { Box } from "../layout/Box"
import { sizeHint } from "../SizeHint"
import type { SizeHint } from "../SizeHint"
import type { Theme } from "../Theme"
import { Button } from "./Button"
import { Label } from "./Label"

/** The side of the icon of the level of detail, in virtual pixels. */
export const DETAIL_ICON_SIZE = 7

/** The heights of the bars of the icon, from its top: the last one stays when simplified. */
const BAR_TOPS = [0, 3, 6] as const

/** The space around the icon in its button, in virtual pixels. */
const BUTTON_PADDING = 1

/**
 * The icon of a level of detail, which shows the one there is: three bars when all of it shows, the bottom
 * one alone when simplified.
 */
export class DetailBars extends Component {


    constructor(public readonly theme: Theme, full = true){
        super()
        this.#full = full
    }


    /** Does it show all the bars? Setting the same value does nothing. */
    public get full(): boolean { return this.#full }

    public set full(full: boolean){
        if(full === this.#full) return
        this.#full = full
        this.invalidate()
    }


    protected computeHint(): SizeHint {
        return sizeHint(DETAIL_ICON_SIZE, DETAIL_ICON_SIZE)
    }

    protected paint(painter: Painter): void {
        painter.push()
        painter.setWhitePixel(this.theme.white)
        painter.setTint(this.theme.textColor)
        for(const top of this.#full ? BAR_TOPS : BAR_TOPS.slice(-1)) painter.rect(0, top, DETAIL_ICON_SIZE, 1)
        painter.pop()
    }


    #full: boolean
}

/** How a simplifiable is set up beyond its theme and content. */
export interface SimplifiableOptions {
    /** A text beside its button, none for the button alone. */
    readonly title?: string

    /** The color of its title, the one of the theme by default. */
    readonly color?: Color

    /** What makes its content while simplified, nothing then by default. */
    readonly reduced?: () => Component

    /** Is it simplified at first? No by default. */
    readonly simplified?: boolean
}

/**
 * A content under a very small button which a click simplifies, and brings back whole: its icon tells which
 * it is. A title may lie beside the button.
 *
 * @remarks
 * The content is built only when it is shown, and built again each time it changes. Simplified with nothing
 * to show for it, it takes the room of its button and title alone.
 */
export class Simplifiable extends Box {


    /** The button a click on which simplifies or brings back. */
    public readonly button: Button

    /** What a click on the button does after it changed, nothing when none. */
    public onToggle: ((simplified: boolean) => void)|null = null

    constructor(
        theme: Theme,

        /** What makes the whole content, each time it is shown. */
        private readonly build: () => Component,

        options: SimplifiableOptions = {},
    ){
        super("column", { gap: 2, align: "stretch" })
        this.#reduced = options.reduced ?? null
        this.#simplified = options.simplified ?? false
        this.#icon = new DetailBars(theme)
        this.button = new Button(theme, this.#icon, { looks: { ...theme.button, padding: BUTTON_PADDING } })
        this.button.onActivate = () => {
            this.simplified = !this.simplified
            this.onToggle?.(this.simplified)
        }
        const header = new Box("row", { gap: 4, align: "center" })
        if(options.title !== undefined){
            header.add(new Label(theme, options.title, options.color ? { color: options.color } : {}))
        }
        header.add(this.button)
        this.add(header, { align: "start" })
        this.#show()
    }


    /** Is it simplified? */
    public get simplified(): boolean { return this.#simplified }

    public set simplified(simplified: boolean){
        if(simplified === this.#simplified) return
        this.#simplified = simplified
        this.#show()
    }

    /** What it shows under its button, none when nothing. */
    public get shown(): Component|null { return this.#content }


    #simplified: boolean
    readonly #reduced: (() => Component)|null
    readonly #icon: DetailBars
    #content: Component|null = null

    /** Put in the content of its level of detail, in place of the one there. */
    #show(): void {
        if(this.#content) this.remove(this.#content)
        this.#content = null
        this.#icon.full = !this.#simplified
        const build = this.#simplified ? this.#reduced : this.build
        if(!build) return
        const content = build()
        content.parent?.remove(content)
        this.#content = content
        this.add(content, { grow: 1 })
    }
}
