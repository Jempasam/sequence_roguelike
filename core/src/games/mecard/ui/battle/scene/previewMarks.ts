import type { Painter } from "../../../../../engine/gpu"
import { Color } from "../../../../../engine/math"
import { Vector2 } from "../../../sim/base/Vector2"
import type { Indicator } from "../../../sim/battle/preview/Preview"
import { NOTICE_EDGE } from "../../look/colors"
import { frameSprite } from "../../look/FxSprites"
import type { FxResolved } from "../../look/FxSprites"
import { anchorOf, strikeDrawings } from "../../look/fxDrawings"
import type { FxDrawing } from "../../look/fxDrawings"
import type { SpriteView } from "../../look/spriteModes"
import type { PlayedStrike, SceneUnit } from "../BattleScene"

import { pointOn } from "./groundMarks"
import type { MarkContext } from "./groundMarks"

/** How opaque the area of a blow is at the start, when no picture of it is played. */
const STRIKE_ALPHA = 0.5

/** How long the head of an arrow is, at least, in pixels. */
const ARROW_HEAD = 5

/** The edge of the zone the unit hovered sees, and how thick it is in pixels. */
const FIELD_EDGE = new Color(1, 0.93, 0.7, 0.8)
const FIELD_THICKNESS = 1

/** How many sides the ring around what is about to act is drawn with. */
const RING_SIDES = 24

/** A blow shown by a picture. */
export type SpriteFx = Extract<FxResolved, { kind: "sprite" }>

/** The tint being set, kept so a frame makes none. */
const TINT = new Color()

/** A blow: the pictures of it, else its area, filled and fading out as it goes. */
export function drawStrike(painter: Painter, strike: PlayedStrike, context: MarkContext): void {
    const { shown } = strike
    const drawings = shown.kind === "sprite"
        ? strikeDrawings(shown.animation, strike.placement, shown.sprite, strike.share, strike.seed)
        : null
    if(shown.kind === "sprite" && drawings){
        for(const drawing of drawings) drawFx(painter, shown, drawing, context.view)
        return
    }
    painter.setTint(TINT.set(1, 1, 1, STRIKE_ALPHA * (1 - strike.share)))
    fillPolygon(painter, strike.area, context.view)
}

/**
 * One drawing of a blow: the frame of its picture, held by its pixel, turned and stretched to its size. A
 * coloration gives the picture its hue: its light and saturation stay, so what is white stays white.
 */
export function drawFx(painter: Painter, shown: SpriteFx, drawing: FxDrawing, view: SpriteView): void {
    const { sprite, animation, coloration } = shown
    const frame = frameSprite(sprite, animation.frames, drawing.frame)
    const [lengthPixels, widthPixels] = [animation.length ?? frame.width, animation.width ?? frame.height]
    const [anchorX, anchorY] = anchorOf(animation, frame)
    const [x, y] = view.pixels(new Vector2(drawing.x, drawing.y))
    painter.push()
    painter.setBlend(animation.blend)
    const [r, g, b] = coloration ?? [1, 1, 1]
    painter.setTint(TINT.set(r, g, b, drawing.alpha))
    if(coloration) painter.setColorMode("hue")
    painter.translate(x, y)
    painter.rotate(drawing.angle)
    painter.scale(drawing.length * view.meter / lengthPixels, drawing.width * view.meter / widthPixels)
    painter.sprite(frame, -anchorX, -anchorY)
    painter.pop()
}

/** Outline a zone seen, all around when its eye sees all around. */
export function drawField(
    painter: Painter, field: readonly Vector2[], allAround: boolean, context: MarkContext,
): void {
    // All around, the first point, the eye, is no corner of the outline.
    const points = (allAround ? field.slice(1) : field).map(point => pointOn(context, point))
    painter.setTint(FIELD_EDGE)
    painter.multiLine(points, FIELD_THICKNESS, true)
}

/** The areas and arrows of an indicator, in its color. Its words are written over the arena, not here. */
export function drawIndicator(painter: Painter, indicator: Indicator, context: MarkContext): void {
    const { r, g, b, a } = indicator.color
    painter.setTint(TINT.set(r, g, b, a))
    switch(indicator.kind){
        case "polygon":
            fillPolygon(painter, indicator.points, context.view)
            break
        case "arrow":
            const points = indicator.points.map(point => context.view.pixels(point))
            drawArrow(painter, points, indicator.width * context.meter)
            break
        default:
            break
    }
}

/** A ring around what is about to act. */
export function drawNoticeRing(painter: Painter, shown: SceneUnit, context: MarkContext): void {
    const [cx, cy] = context.view.pixels(shown.position)
    const radius = shown.unit.radius * context.meter + 2
    const edge = Array.from({ length: RING_SIDES }, (_, side) => {
        const angle = side / RING_SIDES * 2 * Math.PI
        return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius }
    })
    painter.setTint(NOTICE_EDGE)
    painter.multiLine(edge, 1, true)
}

/** Fill a polygon of the arena its first point sees whole, as a fan of triangles from that point. */
function fillPolygon(painter: Painter, points: readonly Vector2[], view: SpriteView): void {
    const pixels = points.map(point => view.pixels(point))
    const [first] = pixels
    if(!first) return
    for(let i = 1; i + 1 < pixels.length; i++){
        const [bx, by] = pixels[i]
        const [cx, cy] = pixels[i + 1]
        painter.triangle(first[0], first[1], bx, by, cx, cy)
    }
}

/** Draw a line through points, a head at the last one pointing the way of the last stretch. */
function drawArrow(painter: Painter, points: readonly (readonly [number, number])[], width: number): void {
    if(points.length < 2) return
    const thickness = Math.max(1, width)
    const [tx, ty] = points[points.length - 1]
    const [px, py] = points[points.length - 2]
    const length = Math.hypot(tx - px, ty - py)
    if(length === 0) return
    const ux = (tx - px) / length
    const uy = (ty - py) / length
    // The head never longer than the last stretch, so a short move still points the right way.
    const head = Math.min(length, Math.max(ARROW_HEAD, thickness * 3))
    const backX = tx - ux * head
    const backY = ty - uy * head
    // The line stops at the back of the head, so it does not poke through the tip.
    const line = [...points.slice(0, -1), [backX, backY] as const].map(([x, y]) => ({ x, y }))
    painter.multiLine(line, thickness)
    const half = head * 0.6
    painter.triangle(tx, ty, backX - uy * half, backY + ux * half, backX + uy * half, backY - ux * half)
}
