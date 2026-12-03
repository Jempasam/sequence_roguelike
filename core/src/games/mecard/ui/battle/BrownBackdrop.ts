import type { Painter } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"
import { Component, EMPTY_HINT, NineSlice, Rect } from "../../../../engine/ui"
import type { SizeHint, Theme } from "../../../../engine/ui"

/** The very dark brown behind the whole battle. */
const BROWN = new Color(0.1, 0.06, 0.03)

/**
 * A plain very dark color laid behind the whole battle, so no other background shows around the panels.
 * It takes the color of the place of the battle when it says one, very dark brown otherwise.
 */
export class BrownBackdrop extends Component {


    constructor(theme: Theme, placeColor?: () => Color|null){
        super()
        this.#theme = theme
        this.#placeColor = placeColor
        this.#color = BROWN.clone()
        this.#fill = NineSlice.flat(theme.white, this.#color)
    }


    protected computeHint(): SizeHint {
        return EMPTY_HINT
    }

    protected paint(painter: Painter): void {
        this.#refresh()
        const { width, height } = this.bounds
        this.#fill.draw(painter, 0, 0, width, height)
    }

    protected override opaqueRect(): Readonly<Rect>|null {
        this.#refresh()
        const { width, height } = this.bounds
        return this.#fill.opaqueInterior(width, height, this.#opaque)
    }

    /** Make the fill of the color of the place now, rebuilt only when that color changed. */
    #refresh(): void {
        const wanted = this.#placeColor?.() ?? BROWN
        if(wanted.equals(this.#color)) return
        this.#color.copyFrom(wanted)
        this.#fill = NineSlice.flat(this.#theme.white, this.#color)
    }


    readonly #theme: Theme
    readonly #placeColor: (() => Color|null)|undefined
    readonly #color: Color
    #fill: NineSlice
    readonly #opaque = new Rect()
}
