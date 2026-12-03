import type { Painter } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"
import { TextLayout } from "../../../../engine/text"
import { Component, NineSlice, sizeHint } from "../../../../engine/ui"
import type { SizeHint, Theme } from "../../../../engine/ui"

/** The steps a round goes through on the screen, in their order. */
export type PhaseStep = "draw"|"choice"|"preparation"|"usables"|"combat"

/** What the block of each step says, its short name when room lacks, and its color. */
const STEPS: readonly { step: PhaseStep, name: string, short: string, color: Color }[] = [
    { step: "draw", name: "PIOCHE", short: "PI", color: new Color(0.22, 0.45, 0.75) },
    { step: "choice", name: "CHOIX", short: "CH", color: new Color(0.25, 0.62, 0.3) },
    { step: "preparation", name: "PRÉPARATION", short: "PR", color: new Color(0.55, 0.32, 0.7) },
    { step: "usables", name: "UTILISABLES", short: "UT", color: new Color(0.8, 0.55, 0.12) },
    { step: "combat", name: "COMBAT", short: "CO", color: new Color(0.75, 0.22, 0.18) },
]

/** How far the point of a block reaches past its body, and its notch into it, in virtual pixels. */
const DEPTH = 5

/** How tall a block is: its point goes out a pixel more at each line toward the middle one. */
const HEIGHT = 2 * DEPTH + 1

/** The room on each side of the name of a block, in virtual pixels. */
const PADDING = 1

/** The space between two blocks, in virtual pixels. */
const SPACE = 1

/** How tall the strip is, the edge of the block lit included, in virtual pixels. */
export const PHASE_STRIP_HEIGHT = HEIGHT + 2

/** The edge around the block of the step shown, and its text. */
const EDGE = new Color(1, 1, 1)

/** The text of the other blocks. */
const QUIET = new Color(0.8, 0.78, 0.72)

/** What the color of a block is multiplied by once its step passed, and before it comes. */
const PASSED = 0.35
const COMING = 0.6

/** A block to draw: what it says, where it starts, how wide its body and point are. */
interface Block {
    readonly text: string
    readonly left: number
    readonly width: number
}

/**
 * The steps of a round side by side, each a colored block with its name, notched on its left and pointed on
 * its right, so they follow one another as arrows. The one of the step shown is bright and edged in white,
 * those passed dark, those to come dull.
 *
 * @remarks
 * In a width its names do not fit, only the step shown keeps its name whole. It shows nothing while no step
 * does, and takes no pointer.
 */
export class PhaseStrip extends Component {


    constructor(
        theme: Theme,
    ){
        super()
        this.#layout = new TextLayout(theme.font, theme.textScale)
        const flat = (color: Color): NineSlice => NineSlice.flat(theme.white, color)
        this.#edge = flat(EDGE)
        this.#fills = STEPS.map(({ color }) => [PASSED, 1, COMING].map(share => {
            return flat(new Color(color.r * share, color.g * share, color.b * share))
        }))
    }


    /** The step lit, none while nothing of a round is shown. Setting the same one does nothing. */
    public get step(): PhaseStep|null { return this.#step }

    public set step(step: PhaseStep|null){
        if(step === this.#step) return
        this.#step = step
        this.invalidate()
    }

    /** What the blocks say in a width, in virtual pixels, from the first step to the last. */
    public namesIn(width: number): string[] {
        return this.#blocks(width).map(block => block.text)
    }


    protected computeHint(): SizeHint {
        const whole = this.#widthOf(STEPS.map(each => each.name))
        const short = this.#widthOf(STEPS.map(each => each.short))
        return sizeHint(short, PHASE_STRIP_HEIGHT, whole, PHASE_STRIP_HEIGHT)
    }

    protected paint(painter: Painter): void {
        const step = this.#step
        if(step === null) return
        const lit = STEPS.findIndex(each => each.step === step)
        const layout = this.#layout
        const blocks = this.#blocks(this.bounds.width)
        const total = this.#widthOf(blocks.map(block => block.text))
        const from = Math.floor((this.bounds.width - total) / 2)
        blocks.forEach(({ text, left, width }, index) => {
            const x = from + left
            if(index === lit) for(const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]){
                this.#arrow(painter, this.#edge, x + dx, 1 + dy, width)
            }
            this.#arrow(painter, this.#fills[index][index < lit ? 0 : index === lit ? 1 : 2], x, 1, width)
            painter.setTint(index === lit ? EDGE : QUIET)
            const room = width - DEPTH
            layout.draw(
                painter, text, x + DEPTH + Math.floor((room - layout.widthOf(text)) / 2),
                1 + Math.floor((HEIGHT - layout.lineHeight) / 2),
            )
        })
    }


    readonly #layout: TextLayout
    readonly #edge: NineSlice

    /** The colors of each block: passed, shown, to come. */
    readonly #fills: readonly (readonly NineSlice[])[]

    #step: PhaseStep|null = null

    /** The blocks as they lie in a width: with every name when they fit, else the one shown alone whole. */
    #blocks(width: number): Block[] {
        const names = STEPS.map(each => each.name)
        const texts = this.#widthOf(names) <= width
            ? names
            : STEPS.map(each => each.step === this.#step ? each.name : each.short)
        let left = 0
        return texts.map(text => {
            const block = { text, left, width: this.#blockWidth(text) }
            left += block.width - DEPTH + SPACE
            return block
        })
    }

    /** How wide a block saying a text is, its point included. */
    #blockWidth(text: string): number {
        return this.#layout.widthOf(text) + 2 * PADDING + 2 * DEPTH
    }

    /** How wide blocks saying some texts are side by side, the notch of each holding the point before. */
    #widthOf(texts: readonly string[]): number {
        const advances = texts.reduce((sum, text) => sum + this.#blockWidth(text) - DEPTH + SPACE, 0)
        return advances - SPACE + DEPTH
    }

    /** Draw the shape of a block, line by line. */
    #arrow(painter: Painter, fill: NineSlice, x: number, y: number, width: number): void {
        for(let line = 0; line < HEIGHT; line++){
            fill.draw(painter, x + DEPTH - Math.abs(line - DEPTH), y + line, width - DEPTH, 1)
        }
    }
}
