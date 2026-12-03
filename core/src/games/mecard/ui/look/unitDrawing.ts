import type { Painter, Sprite } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"
import type { Visual } from "../../sim/base/Visual"
import type { Hitbox } from "../../sim/battle/hitbox/Hitbox"
import type { Unit } from "../../sim/battle/Unit"
import type { SceneUnit } from "../battle/BattleScene"

import { colorOf } from "./colors"
import { hitboxMetrics } from "./hitboxMetrics"
import { drawSprite, modeOf } from "./spriteModes"
import type { SpriteView } from "./spriteModes"
import type { UnitSprites } from "./UnitSprites"

/** The color of the hitbox of a thing without a team: pillars, walls, the ground. */
export const NEUTRAL = new Color(1, 1, 1)

/** How opaque the inside and the edge of a hitbox are, and how thick the edge is in pixels. */
const HITBOX_FILL = 0.12
export const HITBOX_EDGE = 0.6

/** The same for a hitbox that is lit: the one planned, acting or hovered. */
const LIT_FILL = 0.3
const LIT_EDGE = 1
const LIT_THICKNESS = 2

/** How opaque the inside of a hitbox is where nothing else shows the body: no picture, or a tactical view. */
const BARE_FILL = 0.5

/** How far the arrow of the front stands clear of the hitbox, in pixels. */
const ARROW_GAP = 2

/** How much thicker the lines of the arrow of the front are than the edge of the hitbox, in pixels. */
const ARROW_THICKER = 0.75

/** How far the shade under a body lies out of its hitbox, on every side, in meters. */
const SHADE_MARGIN = 0.25

/** How many times the picture of the shade is drawn over itself: faint, it must darken any ground. */
const SHADE_LAYERS = 4

/** How much smaller a clone is drawn than it is. */
export const VANISHING_SCALE = 0.75

/** How white a unit is at the start of its flash when hit. */
const FLASH_ALPHA = 0.8

/** The eight ways a lit sprite is drawn again around itself to outline it, in pixels. */
const AROUND: readonly (readonly [number, number])[] = [
    [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
]

/** The tint being set, kept so a frame makes none. */
const TINT = new Color()

/** The tint to draw the picture of a visual with: its coloration multiplies it, none leaves it as it is. */
export function coloredBy(visual: Visual|null, opacity: number): Color {
    const [r, g, b] = visual?.coloration ?? [1, 1, 1]
    return TINT.set(r, g, b, opacity)
}

/** The hitbox of a unit as it is shown: a clone is drawn smaller than it is. */
export function hitboxOf(unit: Unit): Hitbox {
    return unit.vanishing ? unit.hitbox.scaled(VANISHING_SCALE) : unit.hitbox
}

/**
 * The darker spot under a body: the rectangle around its hitbox, turned the way it faces, with a margin of
 * a few centimeters more on every side, the picture stretched over it. The blend is the caller's.
 */
export function drawShade(
    painter: Painter, shade: Sprite, shown: SceneUnit, hitbox: Hitbox, view: SpriteView,
): void {
    const [length, width] = hitbox.extent
    const [cx, cy] = view.pixels(shown.position)
    painter.setTint(TINT.set(1, 1, 1, shown.opacity))
    painter.push()
    painter.translate(Math.round(cx), Math.round(cy))
    painter.rotate(Math.atan2(shown.direction.y, shown.direction.x))
    painter.scale(
        (length + 2 * SHADE_MARGIN) * view.meter / shade.width,
        (width + 2 * SHADE_MARGIN) * view.meter / shade.height,
    )
    const left = -shade.width / 2
    const top = -shade.height / 2
    for(let layer = 0; layer < SHADE_LAYERS; layer++) painter.sprite(shade, left, top)
    painter.pop()
}

/** How a hitbox is drawn. */
export interface HitboxLook {
    /** Is it the one of a unit planned, acting or hovered? */
    readonly lit: boolean

    /** Does nothing else show the body? Its inside is darker then. */
    readonly bare: boolean
}

/**
 * The hitbox of a body, the exact shape it is hit and clicked by, seen through, in the color of its unit,
 * white for what has no team, and the arrow of where it faces for what may be aimed at. The blend of the
 * painter is the caller's, and it needs its white pixel.
 */
export function drawHitbox(
    painter: Painter, shown: SceneUnit, hitbox: Hitbox, view: SpriteView, { lit, bare }: HitboxLook,
): void {
    const { unit } = shown
    const { r, g, b } = unit.targetable ? colorOf(unit) : NEUTRAL
    const fill = lit ? LIT_FILL : bare ? BARE_FILL : HITBOX_FILL
    const corners = hitbox.outline(shown).map(point => {
        const [x, y] = view.pixels(point)
        return { x, y }
    })
    painter.setTint(TINT.set(r, g, b, fill * shown.opacity))
    painter.polygon(corners)
    painter.setTint(TINT.set(r, g, b, (lit ? LIT_EDGE : HITBOX_EDGE) * shown.opacity))
    painter.multiLine(corners, lit ? LIT_THICKNESS : 1, true)
    if(!unit.targetable) return
    // ARROW //
    const [cx, cy] = view.pixels(shown.position)
    const ahead = shown.direction
    const side = ahead.right
    const half = Math.SQRT1_2
    const right = supportOf(corners, cx, cy, (ahead.x + side.x) * half, (ahead.y + side.y) * half)
    const left = supportOf(corners, cx, cy, (ahead.x - side.x) * half, (ahead.y - side.y) * half)
    const along = (right.reach + left.reach + 2 * ARROW_GAP) * half
    const across = (right.reach - left.reach) * half
    const nx = (ahead.x + side.x) * half
    const ny = (ahead.y + side.y) * half
    const mx = (ahead.x - side.x) * half
    const my = (ahead.y - side.y) * half
    painter.multiLine([
        { x: right.x + nx * ARROW_GAP, y: right.y + ny * ARROW_GAP },
        { x: cx + ahead.x * along + side.x * across, y: cy + ahead.y * along + side.y * across },
        { x: left.x + mx * ARROW_GAP, y: left.y + my * ARROW_GAP },
    ], (lit ? LIT_THICKNESS : 1) + ARROW_THICKER)
}

/**
 * A unit as its sprite, drawn over its hitbox the way its look says, mirrored where it faces left, outlined
 * in white when lit, white as it flashes. The blend of the painter is the caller's.
 */
export function drawUnitSprite(
    painter: Painter, sprites: UnitSprites, shown: SceneUnit, sprite: Sprite, view: SpriteView, lit: boolean,
): void {
    const { unit } = shown
    const look = sprites.look(unit.sprite)
    const mode = modeOf(look, unit.hitbox)
    const position = shown.position.plus(shown.offset)
    const metrics = hitboxMetrics(unit.hitbox, { position, direction: shown.direction })
    if(lit){
        painter.setColorMode("mask")
        painter.setTint(TINT.set(1, 1, 1, shown.opacity))
        for(const [dx, dy] of AROUND){
            painter.push()
            painter.translate(dx, dy)
            drawSprite(painter, sprite, mode, look, metrics, view)
            painter.pop()
        }
        painter.setColorMode("modulate")
    }
    painter.setTint(coloredBy(unit.sprite, shown.opacity))
    drawSprite(painter, sprite, mode, look, metrics, view)
    if(shown.flash > 0){
        painter.setColorMode("mask")
        painter.setTint(TINT.set(1, 1, 1, FLASH_ALPHA * shown.flash * shown.opacity))
        drawSprite(painter, sprite, mode, look, metrics, view)
        painter.setColorMode("modulate")
    }
}

/**
 * The corner of an outline that stands farthest along a direction, a unit long, from a point, with how far
 * along it lies: where a line across that direction touches the shape.
 */
function supportOf(
    corners: readonly { x: number, y: number }[], cx: number, cy: number, dx: number, dy: number,
): { x: number, y: number, reach: number } {
    let best = { x: cx, y: cy, reach: -Infinity }
    for(const corner of corners){
        const reach = (corner.x - cx) * dx + (corner.y - cy) * dy
        if(reach > best.reach) best = { x: corner.x, y: corner.y, reach }
    }
    return best
}
