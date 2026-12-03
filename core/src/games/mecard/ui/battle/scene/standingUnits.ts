import { BILLBOARD_ALL_BUT_AXIS, BILLBOARD_AXIS, billboardAxes } from "../../../../../engine/gpu"
import type { BillboardMode, Painter, Sprite } from "../../../../../engine/gpu"
import { Color, Mat4, Vec3 } from "../../../../../engine/math"
import { Vector2 } from "../../../sim/base/Vector2"
import { hitboxMetrics } from "../../look/hitboxMetrics"
import type { HitboxMetrics } from "../../look/hitboxMetrics"
import type { SpriteLook } from "../../look/spriteLook"
import { modeOf, SPRITE_METER, standingScale, wallSlices } from "../../look/spriteModes"
import { coloredBy } from "../../look/unitDrawing"
import type { UnitSprites } from "../../look/UnitSprites"
import type { SceneUnit } from "../BattleScene"
import type { WorldRect } from "../BoardView"

import type { ArenaProjection } from "./arenaProjection"

/** How much a centered picture leans toward the eye: very little. */
const CENTER_TILT = 0.2

/** The most pictures a repeated one stands as, whatever the size of the hitbox. */
const MOST_PIECES = 400

/** How white a unit is at the start of its flash when hit. */
const FLASH_ALPHA = 0.8

/** The eight ways a lit picture is drawn again around itself to outline it, in pixels. */
const AROUND: readonly (readonly [number, number])[] = [
    [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
]

type Triple = readonly [number, number, number]

/**
 * A picture laid in the world of an arena: where its top left corner lies, on the plane of the ground in
 * pixels and over it, and the way a texel goes across and down it.
 */
export interface Panel {
    readonly sprite: Sprite
    readonly origin: Triple
    readonly across: Triple
    readonly down: Triple
}

/** A unit that does not lie on the ground, as it stands in the world. */
export interface StandingUnit {
    readonly shown: SceneUnit

    /** Is it a solid, opaque, rather than pictures standing? */
    readonly solid: boolean

    /** Its pictures, the farthest first. */
    readonly panels: readonly Panel[]

    /** Where it stands on the ground, from north to south: the greater, the nearer the eye. */
    readonly depth: number

    /** The rectangle of the screen its pictures show in. */
    readonly bounds: WorldRect
}

/** Where the arena lies on the plane of the ground. */
export interface Ground {
    readonly meter: number
    readonly left: number
    readonly top: number
    readonly projection: ArenaProjection
}

/** Does the picture of a unit stand over the ground, rather than lie on it? */
export function stands(shown: SceneUnit, look: SpriteLook): boolean {
    if(shown.unit.zone) return false
    const mode = modeOf(look, shown.unit.hitbox)
    return mode === "feet" || mode === "center" || mode === "repeat" || mode === "wall"
}

/** A unit as it stands, none when its picture lies on the ground or is not loaded. */
export function standingUnit(shown: SceneUnit, sprites: UnitSprites, ground: Ground): StandingUnit|null {
    const sprite = sprites.of(shown.unit.sprite)
    if(!sprite || shown.unit.zone) return null
    const look = sprites.look(shown.unit.sprite)
    if(!stands(shown, look)) return null
    const mode = modeOf(look, shown.unit.hitbox)
    const { meter, left, top, projection } = ground
    const position = shown.position.plus(shown.offset)
    const metrics = hitboxMetrics(shown.unit.hitbox, { position, direction: shown.direction })
    const pixels = (point: Vector2) => [left + point.x * meter, top + point.y * meter] as const
    const view = { meter, pixels }
    const lift = look.lift * meter
    const flip = metrics.direction.x < 0
    const center = view.pixels(metrics.center)
    let panels: Panel[]
    if(mode === "wall") panels = wallPanels(sprite, metrics, view.pixels, meter, lift)
    else if(mode === "repeat"){
        const along = metrics.length >= metrics.width ? metrics.direction : metrics.direction.right
        const long = Math.max(metrics.length, metrics.width)
        const short = Math.min(metrics.length, metrics.width)
        const count = Math.min(MOST_PIECES, Math.max(1, Math.round(long / short)))
        const scale = Math.max(short, 0.1) * meter / sprite.width
        panels = Array.from({ length: count }, (_, index) => {
            return view.pixels(metrics.center.plus(along.times((index + 0.5) / count * long - long / 2)))
        }).sort((a, b) => a[1] - b[1]).map(([x, y]) => upright(sprite, [x, y, lift], scale, "feet", flip, projection))
    } else {
        const scale = standingScale(metrics, view)
        const anchor = mode === "center" ? "center" : "feet"
        panels = [upright(sprite, [center[0], center[1], lift], scale, anchor, flip, projection)]
    }
    return { shown, solid: mode === "wall", panels, depth: center[1], bounds: boundsOf(panels, projection) }
}

/** Draw the pictures of a unit, with the tint, the blend and the depth test the painter has. */
export function drawStanding(painter: Painter, standing: StandingUnit, lit: boolean): void {
    const { shown, panels } = standing
    const tint = new Color()
    if(lit && !standing.solid){
        painter.setColorMode("mask")
        painter.setTint(tint.set(1, 1, 1, shown.opacity))
        for(const [dx, dy] of AROUND){
            for(const panel of panels) drawPanel(painter, panel, [dx, dy])
        }
        painter.setColorMode("modulate")
    }
    painter.setTint(coloredBy(shown.unit.sprite, shown.opacity))
    for(const panel of panels) drawPanel(painter, panel)
    if(shown.flash > 0){
        painter.setColorMode("mask")
        painter.setTint(tint.set(1, 1, 1, FLASH_ALPHA * shown.flash * shown.opacity))
        for(const panel of panels) drawPanel(painter, panel)
        painter.setColorMode("modulate")
    }
}

const PLACING = new Mat4()

/** Draw a panel, moved by some pixels along its own directions. */
function drawPanel(painter: Painter, panel: Panel, moved: readonly [number, number] = [0, 0]): void {
    const { sprite, origin, across, down } = panel
    const wide = Math.hypot(...across) || 1
    const tall = Math.hypot(...down) || 1
    const { elements } = PLACING.identity()
    for(let axis = 0; axis < 3; axis++){
        elements[axis] = across[axis]
        elements[4 + axis] = down[axis]
        elements[12 + axis] = origin[axis] + across[axis] / wide * moved[0] + down[axis] / tall * moved[1]
    }
    painter.push()
    painter.transform(PLACING)
    painter.sprite(sprite, 0, 0)
    painter.pop()
}

/**
 * A picture standing on a point, its bottom on it, or centered on it. A picture standing on it turns around
 * the vertical alone; a centered one keeps its heading and leans a little toward the eye. Its height is
 * stretched so the tilted eye sees it as tall as it is drawn.
 *
 * @param scale - How many pixels of the ground a texel takes.
 */
function upright(
    sprite: Sprite, [x, y, z]: Triple, scale: number, anchor: "feet"|"center", flip: boolean,
    projection: ArenaProjection,
): Panel {
    const toEye = projection.toEyeInto(x, y, z, new Vec3())
    const mode: BillboardMode = anchor === "feet" ? BILLBOARD_AXIS : BILLBOARD_ALL_BUT_AXIS
    const axes = billboardAxes(mode, [toEye.x, toEye.y, toEye.z], 0, anchor === "feet" ? 0 : CENTER_TILT)
    const right: Triple = axes.right[0] >= 0 ? axes.right : [-axes.right[0], -axes.right[1], -axes.right[2]]
    const up: Triple = axes.up
    const sin = Math.sin(projection.elevation)
    const seen = up[2] * Math.cos(projection.elevation) - up[1] * sin
    const stretch = 1 / Math.max(0.2, seen)
    let size = scale
    let [baseY, baseZ] = [y, z]
    if(anchor === "center"){
        // RAISED OUT OF THE GROUND, ALONG THE WAY TO THE EYE SO IT SHOWS IN THE SAME PLACE //
        const raise = Math.max(0, up[2] * sprite.height * scale * stretch / 2 - z)
        const toward = raise / sin
        baseY = y + toward * Math.cos(projection.elevation)
        baseZ = z + raise
        size = scale * projection.scaleAt(y, z) / projection.scaleAt(baseY, baseZ)
    }
    const tall = sprite.height * size * stretch
    const half = sprite.width * size / 2
    const drop = anchor === "center" ? tall / 2 : 0
    const turned = flip ? -1 : 1
    const origin: Triple = [
        x - right[0] * half * turned + up[0] * (tall - drop),
        baseY - right[1] * half * turned + up[1] * (tall - drop),
        baseZ - right[2] * half * turned + up[2] * (tall - drop),
    ]
    return {
        sprite, origin,
        across: [right[0] * size * turned, right[1] * size * turned, right[2] * size * turned],
        down: [-up[0] * size * stretch, -up[1] * size * stretch, -up[2] * size * stretch],
    }
}

/**
 * A wall as a solid: the top third of its picture on its bounding box, raised by the height of the wall, and
 * its four sides under it, the long ones and the short ones each from its part of the picture.
 */
function wallPanels(
    sprite: Sprite, metrics: HitboxMetrics, pixels: (point: Vector2) => readonly [number, number],
    meter: number, lift: number,
): Panel[] {
    const slices = wallSlices(sprite)
    const height = (sprite.height - slices.top.height) / SPRITE_METER * meter
    const along = metrics.direction
    const across = along.right
    const longest = Math.max(metrics.length, metrics.width)
    const sides = [
        { looks: along, reach: metrics.length / 2, size: metrics.width },
        { looks: along.times(-1), reach: metrics.length / 2, size: metrics.width },
        { looks: across, reach: metrics.width / 2, size: metrics.length },
        { looks: across.times(-1), reach: metrics.width / 2, size: metrics.length },
    ].map(({ looks, reach, size }) => {
        const runs = new Vector2(looks.y, -looks.x)
        const middle = metrics.center.plus(looks.times(reach))
        return {
            looks, reach, long: size >= longest,
            from: pixels(middle.minus(runs.times(size / 2))), to: pixels(middle.plus(runs.times(size / 2))),
        }
    }).sort((a, b) => a.looks.y - b.looks.y)
    const panels: Panel[] = sides.map(({ long, from, to }) => {
        const slice = long ? slices.long : slices.short
        return {
            sprite: slice,
            origin: [from[0], from[1], lift + height],
            across: [(to[0] - from[0]) / slice.width, (to[1] - from[1]) / slice.width, 0],
            down: [0, 0, -height / slice.height],
        }
    })
    // THE TOP, ITS BOTTOM EDGE ON THE LONG SIDE THAT LOOKS MOST TOWARD THE EYE //
    const front = [...sides].reverse().find(side => side.long) ?? sides[sides.length - 1]
    const depth = 2 * front.reach * meter
    const back = [-front.looks.x * depth, -front.looks.y * depth]
    const { top } = slices
    panels.push({
        sprite: top,
        origin: [front.from[0] + back[0], front.from[1] + back[1], lift + height],
        across: [(front.to[0] - front.from[0]) / top.width, (front.to[1] - front.from[1]) / top.width, 0],
        down: [-back[0] / top.height, -back[1] / top.height, 0],
    })
    return panels
}

/** The rectangle of the screen some panels show in. */
function boundsOf(panels: readonly Panel[], projection: ArenaProjection): WorldRect {
    let left = Infinity
    let top = Infinity
    let right = -Infinity
    let bottom = -Infinity
    for(const { sprite, origin, across, down } of panels){
        for(const [u, v] of [[0, 0], [sprite.width, 0], [sprite.width, sprite.height], [0, sprite.height]]){
            const point = projection.toScreen(
                origin[0] + across[0] * u + down[0] * v,
                origin[1] + across[1] * u + down[1] * v,
                origin[2] + across[2] * u + down[2] * v,
            )
            left = Math.min(left, point.x)
            right = Math.max(right, point.x)
            top = Math.min(top, point.y)
            bottom = Math.max(bottom, point.y)
        }
    }
    return { left, top, right, bottom }
}
