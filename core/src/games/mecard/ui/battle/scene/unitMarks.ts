import type { Painter } from "../../../../../engine/gpu"
import { coloredBy, drawHitbox, drawUnitSprite, hitboxOf } from "../../look/unitDrawing"
import type { SceneUnit } from "../BattleScene"

import { drawGroundShade } from "./groundMarks"
import type { MarkContext } from "./groundMarks"

/** How thick a tie between two units is drawn, in meters. */
const TETHER_THICKNESS = 0.2

/**
 * What lies under a unit: its shade, then its hitbox, the exact shape it is hit and clicked by, seen through,
 * in the color of the unit, white for what has no team, and the arrow of where it faces. It is lit while the
 * unit is planned, acting or hovered. A body that takes no room has its hitbox too: it is what is clicked.
 */
export function drawBody(painter: Painter, shown: SceneUnit, context: MarkContext): void {
    const { unit } = shown
    const hitbox = hitboxOf(unit)
    drawGroundShade(painter, shown, hitbox, context)
    painter.setBlend("alpha")
    const bare = context.tactical || !context.sprites.of(unit.sprite)
    drawHitbox(painter, shown, hitbox, context.view, { lit: context.isLit(unit), bare })
}

/**
 * The ties between units, from one to the other where the scene has them: the picture of the tie stretched,
 * a plain line in its color while it has none, under the sprites.
 */
export function drawTethers(
    painter: Painter, seen: (shown: SceneUnit) => boolean, context: MarkContext,
): void {
    const { scene, meter } = context
    for(const { from, to, visual } of scene.tethers){
        const a = scene.of(from)
        const b = scene.of(to)
        if(!a?.alive || !b?.alive || !seen(a) || !seen(b)) continue
        const [ax, ay] = context.view.pixels(a.position)
        const [bx, by] = context.view.pixels(b.position)
        painter.setTint(coloredBy(visual, 1))
        const rope = context.sprites.tether(visual)
        if(rope) rope.draw(painter, { x: ax, y: ay }, { x: bx, y: by }, TETHER_THICKNESS * meter)
        else {
            const thickness = Math.max(1, TETHER_THICKNESS * meter / 3)
            painter.multiLine([{ x: ax, y: ay }, { x: bx, y: by }], thickness, false)
        }
    }
}

/** A unit whose picture lies on the ground, drawn there over its hitbox. */
export function drawLyingUnit(painter: Painter, shown: SceneUnit, context: MarkContext): void {
    const sprite = context.sprites.of(shown.unit.sprite)
    if(!sprite) return
    painter.setBlend("alpha")
    drawUnitSprite(painter, context.sprites, shown, sprite, context.view, context.isLit(shown.unit))
    painter.setBlend("cutout")
}
