import type { Painter, Sprite } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"
import { Component, sizeHint } from "../../../../engine/ui"
import type { SizeHint, Theme, UiEvent } from "../../../../engine/ui"
import { visual } from "../../sim/base/Visual"
import type { Card } from "../../sim/card/Card"
import { typeColorOf } from "../look/colors"
import type { UnitSprites } from "../look/UnitSprites"

/** The size of a tiny card, that of its pictures, in virtual pixels. */
export const TINY_CARD_WIDTH = 11
export const TINY_CARD_HEIGHT = 14

/** The pictures of the cards that rain over the map: the paper, then the band and the strip, to be tinted. */
const PAPER = visual("ambient/card")
const BAND = visual("ambient/card_band")
const STRIP = visual("ambient/card_strip")

/** The paper of a card while its picture is not loaded, and how tall its band and wide its strip are then. */
const BARE = new Color(0.9, 0.83, 0.68)
const BAND_HEIGHT = 3
const STRIP_WIDTH = 1

/** The face of a card the viewer may not see. */
const HIDDEN = new Color(0.5, 0.36, 0.22)

/** The edge of a card another unit put in the chain: the violet of control. */
const BORROWED_EDGE = new Color(0.85, 0.5, 1)

/** The veil over a card read already, or that cannot be picked. */
const VEIL = new Color(0.12, 0.07, 0.03, 0.6)

const WHITE = new Color()

/**
 * A card as small as those that rain over the map: its paper, the band of the color of what it gives and the
 * strip of the color of what it takes. It tells its clicks and its hover as a card drawn whole, and bears the
 * same marks.
 */
export class TinyCard extends Component {


    /** What a click does, nothing when none. */
    public onPick: (() => void)|null = null

    /** What the pointer coming over it or leaving does, nothing when none. */
    public onHover: ((over: boolean) => void)|null = null

    /** Is it drawn behind a veil? */
    public dimmed = false

    /** Was it put in the chain by another unit? It then shows a violet edge. */
    public borrowed = false

    /** The color of the edge it is outlined in while it is looked at, none when it is not. */
    public edge: Color|null = null

    /** What crosses it out, none for a card that is not. */
    public cross: Sprite|null = null

    constructor(
        public readonly theme: Theme,

        /** The card, none when the viewer may not see it. */
        public readonly card: Card|null,

        /** Where its pictures come from. */
        public readonly sprites: UnitSprites,
    ){
        super()
    }


    protected override get interactive(): boolean { return true }

    protected computeHint(): SizeHint {
        return sizeHint(TINY_CARD_WIDTH, TINY_CARD_HEIGHT)
    }

    protected paint(painter: Painter): void {
        const { width, height } = this.bounds
        painter.push()
        painter.setWhitePixel(this.theme.white)
        this.#paintFace(painter, width, height)
        if(this.borrowed) this.#paintEdge(painter, width, height, BORROWED_EDGE)
        if(this.edge) this.#paintEdge(painter, width, height, this.edge)
        if(this.dimmed){
            painter.setTint(VEIL)
            painter.rect(0, 0, width, height)
        }
        if(this.cross){
            painter.setTint(WHITE)
            painter.scale(width / this.cross.width, width / this.cross.width)
            painter.sprite(this.cross, 0, 0)
        }
        painter.pop()
    }

    protected override handle(event: UiEvent): void {
        if(event.type !== "pointer-down" || event.button !== 0) return
        event.consume()
        this.onPick?.()
    }

    protected override hoverChanged(): void {
        this.invalidate()
        this.onHover?.(this.hovered)
    }


    /** The paper, the band and the strip, or the back of a card unseen; flat without the pictures. */
    #paintFace(painter: Painter, width: number, height: number): void {
        const { card } = this
        if(!card){
            painter.setTint(HIDDEN)
            painter.rect(0, 0, width, height)
            return
        }
        const paper = this.sprites.of(PAPER)
        if(paper){
            painter.setTint(WHITE)
            painter.sprite(paper, 0, 0)
        } else {
            painter.setTint(BARE)
            painter.rect(0, 0, width, height)
        }
        const band = this.sprites.of(BAND)
        painter.setTint(typeColorOf(card.output))
        if(band) painter.sprite(band, 0, 0)
        else painter.rect(0, 0, width, BAND_HEIGHT)
        if(!card.input) return
        const strip = this.sprites.of(STRIP)
        painter.setTint(typeColorOf(card.input))
        if(strip) painter.sprite(strip, 0, 0)
        else painter.rect(width - STRIP_WIDTH, BAND_HEIGHT, STRIP_WIDTH, height - BAND_HEIGHT)
    }

    #paintEdge(painter: Painter, width: number, height: number, color: Color): void {
        painter.setTint(color)
        painter.rect(0, 0, width, 1)
        painter.rect(0, height - 1, width, 1)
        painter.rect(0, 0, 1, height)
        painter.rect(width - 1, 0, 1, height)
    }
}
