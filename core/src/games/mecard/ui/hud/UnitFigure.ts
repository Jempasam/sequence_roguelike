import type { Painter } from "../../../../engine/gpu"
import { TextLayout } from "../../../../engine/text"
import { Component, sizeHint } from "../../../../engine/ui"
import type { SizeHint, Theme } from "../../../../engine/ui"
import type { Unit } from "../../sim/battle/Unit"
import type { BattleScene, SceneUnit } from "../battle/BattleScene"
import { hitboxMetrics } from "../look/hitboxMetrics"
import { modeOf, SPRITE_METER, spriteReach, standingScale } from "../look/spriteModes"
import type { SpriteView } from "../look/spriteModes"
import { drawHitbox, drawShade, drawUnitSprite, hitboxOf } from "../look/unitDrawing"
import type { UnitSprites } from "../look/UnitSprites"

/** The side of the square a unit is drawn in, in virtual pixels. */
export const FIGURE_SIZE = 48

/** How many pixels a meter takes at most: a sprite of a unit of the base size twice as large as drawn. */
const MOST_METER = 2 * SPRITE_METER

/** The room kept around the hitbox for the arrow of where it faces, in pixels. */
const ARROW_ROOM = 5

/** What the opacity of a unit the players do not see is multiplied by. */
const UNSEEN_OPACITY = 0.5

/**
 * A unit drawn in a small square as it is on the arena: its shade, its hitbox lit as the one of the unit
 * selected, with the arrow of where it faces, and its sprite; the initial of its name for one with no sprite.
 */
export class UnitFigure extends Component {


    constructor(
        public readonly theme: Theme,
        public readonly sprites: UnitSprites,
        public readonly scene: BattleScene,
        public readonly unit: Unit,

        /** Do the players see it? One they do not see is drawn faded. */
        public readonly seen = true,
    ){
        super()
        this.#text = new TextLayout(theme.font, theme.textScale)
        this.#drawn = this.#state()
    }


    /** Draw it again when the scene turned, moved or flashed it since it was last looked at. */
    public sync(): void {
        const state = this.#state()
        if(state === this.#drawn) return
        this.#drawn = state
        this.invalidate()
    }


    protected computeHint(): SizeHint {
        return sizeHint(FIGURE_SIZE, FIGURE_SIZE)
    }

    protected paint(painter: Painter): void {
        const found = this.scene.of(this.unit)
        if(!found) return
        const shown: SceneUnit = { ...found, opacity: this.seen ? 1 : UNSEEN_OPACITY }
        const { width, height } = this.bounds
        const { view, x, y } = this.#fit(shown, width, height)
        painter.push()
        painter.setWhitePixel(this.theme.white)
        painter.clip(0, 0, width, height)
        const hitbox = hitboxOf(this.unit)
        const shade = this.sprites.shade
        if(shade) drawShade(painter, shade, shown, hitbox, view)
        const sprite = this.sprites.of(this.unit.sprite)
        drawHitbox(painter, shown, hitbox, view, { lit: true, bare: !sprite })
        if(sprite) drawUnitSprite(painter, this.sprites, shown, sprite, view, true)
        else this.#text.draw(painter, this.unit.name.slice(0, 1), Math.round(x) - 1, Math.round(y) - 4)
        painter.pop()
    }


    readonly #text: TextLayout

    /** What of the unit was last looked at, as a text. */
    #drawn: string

    #state(): string {
        const shown = this.scene.of(this.unit)
        if(!shown) return ""
        const { direction, offset, flash } = shown
        return `${direction.x} ${direction.y} ${offset.x} ${offset.y} ${flash}`
    }

    /**
     * Where a unit is drawn in a room: as large as fits it whole, centered, up to the most.
     *
     * @returns The view that draws it, and where its position lies.
     */
    #fit(shown: SceneUnit, width: number, height: number): { view: SpriteView, x: number, y: number } {
        const { unit } = this
        const metrics = hitboxMetrics(unit.hitbox, shown)
        const most: SpriteView = { meter: MOST_METER, pixels: () => [0, 0] }
        const body = metrics.outer / 2 * MOST_METER + ARROW_ROOM
        let above = body
        let wide = 2 * body
        const sprite = this.sprites.of(unit.sprite)
        if(sprite){
            const look = this.sprites.look(unit.sprite)
            const mode = modeOf(look, unit.hitbox)
            above = Math.max(above, spriteReach(sprite, mode, look, metrics, most))
            if(mode === "feet" || mode === "center") wide = Math.max(wide, sprite.width * standingScale(metrics, most))
        }
        const share = Math.min(1, width / wide, height / (above + body))
        const meter = MOST_METER * share
        const x = width / 2
        const y = (height - (above + body) * share) / 2 + above * share
        const { position } = shown
        const view: SpriteView = {
            meter, pixels: point => [x + (point.x - position.x) * meter, y + (point.y - position.y) * meter],
        }
        return { view, x, y }
    }
}
