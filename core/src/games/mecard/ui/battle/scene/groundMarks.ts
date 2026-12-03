import type { Painter } from "../../../../../engine/gpu"
import { Color } from "../../../../../engine/math"
import type { Point } from "../../../../../engine/math"
import type { ArenaShape } from "../../../sim/arena/ArenaShape"
import { Vector2 } from "../../../sim/base/Vector2"
import type { Battle } from "../../../sim/battle/Battle"
import type { Hitbox } from "../../../sim/battle/hitbox/Hitbox"
import type { Unit } from "../../../sim/battle/Unit"
import { FEET_DROP, SPRITE_METER } from "../../look/spriteModes"
import type { SpriteView } from "../../look/spriteModes"
import { coloredBy, drawShade, HITBOX_EDGE, NEUTRAL } from "../../look/unitDrawing"
import type { UnitSprites } from "../../look/UnitSprites"
import type { BattleScene, SceneUnit } from "../BattleScene"

/** The ink of the lines drawn over the ground. */
export const INK = new Color(0.1, 0.06, 0.03)

/** The ink of the grid, as the paths of the map of the journey. */
const GRID = new Color(0.3, 0.2, 0.13, 0.35)

/** How thick the lines of the grid are, in pixels. */
const GRID_THICKNESS = 2

/** How thick the line around the floor is, in pixels. */
const OUTLINE_THICKNESS = 3

/** The line around a wall standing within the floor: the edge of the hitbox of a unit that is a wall. */
const HOLE_EDGE = new Color(NEUTRAL.r, NEUTRAL.g, NEUTRAL.b, HITBOX_EDGE)

/** How far to each side of a line of the grid the floor is looked at, in meters. */
const HAIR = 1e-6

/** The dot of a hazard in the tactical view. */
const TACTICAL_MARK = new Color(1, 1, 1, 0.6)

/**
 * What the marks of the ground are drawn with: where the arena lies on its plane, in pixels of the world,
 * and what shows of it.
 */
export interface MarkContext {
    readonly scene: BattleScene
    readonly sprites: UnitSprites

    /** How many pixels a meter takes. */
    readonly meter: number

    /** Where the point (0, 0) of the arena lies on the plane. */
    readonly left: number
    readonly top: number

    /** Is the arena drawn as a plan? */
    readonly tactical: boolean

    /** Where the arena lies on the plane, for the pictures to be drawn on it. */
    readonly view: SpriteView

    /** Is a unit planned, acting or hovered? */
    isLit(unit: Unit): boolean
}

/** A point of the arena on the plane, as a point. */
export function pointOn(context: MarkContext, point: Vector2): Point {
    const [x, y] = context.view.pixels(point)
    return { x, y }
}

/** The stretches of a line of the grid of a shape with floor on both sides, none along one of its sides. */
function stretches(shape: ArenaShape, upright: boolean, at: number): [from: number, to: number][] {
    const after = shape.floorSpans(upright, at + HAIR)
    return shape.floorSpans(upright, at - HAIR).flatMap(([from, to]) => {
        return after.flatMap(([start, end]): [number, number][] => {
            const low = Math.max(from, start)
            const high = Math.min(to, end)
            return high - low > HAIR ? [[low, high]] : []
        })
    })
}

/** The grid of the meters, on the floor alone. */
export function drawGrid(painter: Painter, battle: Battle, context: MarkContext): void {
    const { shape, width, height } = battle.arena
    const { meter, left, top } = context
    painter.setTint(GRID)
    // The lines of the grid have the picture of the paths of the map of the journey, when loaded.
    const rope = context.sprites.rope
    const line = (ax: number, ay: number, bx: number, by: number): void => {
        if(rope) rope.draw(painter, { x: ax, y: ay }, { x: bx, y: by }, GRID_THICKNESS)
        else painter.rect(Math.min(ax, bx), Math.min(ay, by), Math.max(1, bx - ax), Math.max(1, by - ay))
    }
    // EACH LINE OF THE GRID, ON THE STRETCHES WHERE FLOOR LIES ON BOTH ITS SIDES //
    for(let x = 1; x < width; x++){
        const at = left + x * meter
        for(const [from, to] of shape ? stretches(shape, true, x) : [[0, height]]){
            line(at, top + from * meter, at, top + to * meter)
        }
    }
    for(let y = 1; y < height; y++){
        const at = top + y * meter
        for(const [from, to] of shape ? stretches(shape, false, y) : [[0, width]]){
            line(left + from * meter, at, left + to * meter, at)
        }
    }
}

/** A thick line around the floor: the box of a plain square, else the first loop of its shape. */
export function drawOutline(painter: Painter, battle: Battle, context: MarkContext): void {
    const { shape, width, height } = battle.arena
    const loop = shape?.loops[0] ?? [
        new Vector2(0, 0), new Vector2(width, 0), new Vector2(width, height), new Vector2(0, height),
    ]
    painter.setBlend("alpha")
    painter.setTint(INK)
    painter.multiLine(loop.map(point => pointOn(context, point)), OUTLINE_THICKNESS, true)
    painter.setBlend("cutout")
}

/** A thin white line around each wall standing within the floor, on the ground it takes. */
export function drawHoleEdges(painter: Painter, battle: Battle, context: MarkContext): void {
    const holes = battle.arena.shape?.loops.slice(1) ?? []
    painter.setBlend("alpha")
    painter.setTint(HOLE_EDGE)
    for(const hole of holes) painter.multiLine(hole.map(point => pointOn(context, point)), 1, true)
    painter.setBlend("cutout")
}

/** The darker spot under a body, none in the tactical view or before its picture is loaded. */
export function drawGroundShade(
    painter: Painter, shown: SceneUnit, hitbox: Hitbox, context: MarkContext,
): void {
    const shade = context.sprites.shade
    if(!shade || context.tactical) return
    painter.setBlend("alpha")
    drawShade(painter, shade, shown, hitbox, context.view)
    painter.setBlend("cutout")
}

/**
 * The bodies lying on the ground, under those standing: each as its picture, or as a dot of the color its
 * visual gives where it has none.
 */
export function drawHazards(painter: Painter, showing: readonly SceneUnit[], context: MarkContext): void {
    const faded = new Color()
    for(const shown of showing){
        const { unit, position, opacity } = shown
        if(!unit.zone) continue
        const [x, y] = context.view.pixels(position)
        if(context.tactical){
            painter.setBlend("alpha")
            const { r, g, b, a } = TACTICAL_MARK
            painter.setTint(faded.set(r, g, b, a * opacity))
            painter.circle(x, y, Math.max(3, unit.radius * context.meter))
            painter.setBlend("cutout")
            continue
        }
        const sprite = context.sprites.of(unit.sprite)
        drawGroundShade(painter, shown, unit.hitbox, context)
        if(!sprite){
            const [r, g, b] = unit.sprite.color
            painter.setBlend("alpha")
            painter.setTint(faded.set(r, g, b, opacity))
            painter.circle(x, y, 3)
            painter.setBlend("cutout")
            continue
        }
        painter.setBlend("alpha")
        painter.setTint(coloredBy(unit.sprite, opacity))
        const scale = context.meter / SPRITE_METER
        painter.push()
        const left = Math.round(x - sprite.width * scale / 2)
        painter.translate(left, Math.round(y + (FEET_DROP - sprite.height) * scale))
        painter.scale(scale, scale)
        painter.sprite(sprite, 0, 0)
        painter.pop()
        painter.setBlend("cutout")
    }
}
