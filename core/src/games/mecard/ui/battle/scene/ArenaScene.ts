import { Camera, RenderTexture, TextureSurface } from "../../../../../engine/gpu"
import type { Painter, Sprite } from "../../../../../engine/gpu"
import { Color } from "../../../../../engine/math"
import type { ArenaShape } from "../../../sim/arena/ArenaShape"
import type { Visual } from "../../../sim/base/Visual"
import { arenaStyle } from "../../look/arenaStyles"
import { coloredBy } from "../../look/unitDrawing"
import type { UnitSprites } from "../../look/UnitSprites"
import { arenaKey } from "../../look/visualPath"
import type { WorldRect } from "../BoardView"

import type { ArenaProjection } from "./arenaProjection"
import { GHOST_ALPHA, ReliefScenery } from "./reliefScenery"
import type { ReliefModels } from "./reliefScenery"
import { SheetScenery } from "./sheetScenery"
import { drawStanding } from "./standingUnits"
import type { StandingUnit } from "./standingUnits"

/** How far past the box of the arena the marks of the ground may reach, in meters. */
const MARK_MARGIN = 1

/** How high over the floor the marks of the ground are laid, in pixels, so they do not flicker with it. */
const MARK_LIFT = 0.5

/** From which opacity a solid is drawn opaque, writing its depth. */
const OPAQUE = 0.99

const CLEAR = new Color(0, 0, 0, 0)

/** What a scene is drawn from at a frame. */
export interface SceneFrame {
    readonly shape: ArenaShape

    /** Is its scenery drawn? Without it, the scene is transparent around what is marked and who stands. */
    readonly scenery: boolean

    /** The look of the arena, its own or the one of its place, none for flat colors. */
    readonly look: Visual|null

    /** The room of the world it fills. */
    readonly room: WorldRect

    /** How many pixels a meter takes, and where the point (0, 0) of the arena lies on the ground plane. */
    readonly meter: number
    readonly left: number
    readonly top: number

    readonly projection: ArenaProjection
    readonly sprites: UnitSprites

    /** The units that do not lie on the ground. */
    readonly standing: readonly StandingUnit[]

    isLit(standing: StandingUnit): boolean

    /** Draw what lies on the ground, flat, on its plane. */
    drawMarks(painter: Painter): void

    /** Draw what is previewed, flat on the plane of the ground, shown over everything of the scene. */
    drawPreviews(painter: Painter): void
}

/** A texture laid flat on the plane of the ground, with where it lies. */
interface Layer {
    readonly sprite: Sprite
    readonly x: number
    readonly y: number
}

/** A texture drawn into, of the size last asked for. */
class Target {

    public surface: TextureSurface|null = null

    /** The texture of a size, made again for another one: a texture only grows, and an arena also shrinks. */
    public of(
        painter: Painter, width: number, height: number, camera: Camera, depth: boolean,
    ): TextureSurface {
        const held = this.surface
        if(held && held.texture.width === width && held.texture.height === height){
            held.camera = camera
            return held
        }
        this.dispose()
        const texture = new RenderTexture(painter.gpu, width, height, depth ? { depth: "renderbuffer" } : {})
        return this.surface = new TextureSurface(painter.gpu, texture, camera)
    }

    public dispose(): void {
        this.surface?.texture.dispose()
        this.surface = null
    }
}

/**
 * An arena seen by a tilted eye, drawn into a texture as large as its room: its scenery, what is marked on
 * its ground, kept flat in a texture of its own, and the units standing on it. Where something of the scenery
 * stands before the floor, the floor, the marks and the units show through it; a unit that is a solid lets
 * only the units show through. What is previewed lies on the ground too, in another texture laid over all.
 */
export class ArenaScene {


    /**
     * Draw the scene of a frame into its texture, then give the painter back its target.
     *
     * @param painter - One with no transform and no clip.
     */
    public render(painter: Painter, frame: SceneFrame): void {
        const target = painter.surface
        const marks = this.#drawLayer(painter, frame, this.#marks, layer => frame.drawMarks(layer))
        const previews = this.#drawLayer(painter, frame, this.#previews, layer => frame.drawPreviews(layer))
        const { room } = frame
        const width = Math.max(1, Math.round(room.right - room.left))
        const height = Math.max(1, Math.round(room.bottom - room.top))
        const scene = this.#scene.of(painter, width, height, frame.projection.camera(), true)
        painter.push()
        painter.setTarget(scene)
        painter.clear(CLEAR, true)
        this.#drawWorld(painter, frame, marks)
        this.#drawInFront(painter, previews)
        painter.pop()
        painter.setTarget(target)
    }

    /** Lay the scene last rendered over the room, when there is one. */
    public draw(painter: Painter, room: WorldRect): void {
        const surface = this.#scene.surface
        if(!surface || !(surface.texture instanceof RenderTexture)) return
        painter.push()
        painter.setBlend("alpha")
        painter.setTint(this.#plain)
        painter.translate(room.left, room.top)
        painter.sprite(surface.texture.sprite, 0, 0)
        painter.pop()
    }

    /** Free its textures and models: they are made again if it is rendered again. */
    public dispose(): void {
        this.#scene.dispose()
        this.#marks.dispose()
        this.#previews.dispose()
        this.#sheet.dispose()
        this.#relief.dispose()
    }


    readonly #scene = new Target()
    readonly #marks = new Target()
    readonly #previews = new Target()
    readonly #sheet = new SheetScenery()
    readonly #relief = new ReliefScenery()
    readonly #plain = new Color()
    readonly #tint = new Color()

    /** Draw flat into a texture what lies on the ground, and give it with where it lies on the plane. */
    #drawLayer(painter: Painter, frame: SceneFrame, into: Target, draw: (painter: Painter) => void): Layer {
        const { shape, meter } = frame
        const x = Math.floor(frame.left - MARK_MARGIN * meter)
        const y = Math.floor(frame.top - MARK_MARGIN * meter)
        const width = Math.max(1, Math.ceil((shape.width + 2 * MARK_MARGIN) * meter))
        const height = Math.max(1, Math.ceil((shape.height + 2 * MARK_MARGIN) * meter))
        const camera = new Camera(width, height)
        camera.position.set(x + Math.floor(width / 2), y + Math.floor(height / 2), 0)
        const surface = into.of(painter, width, height, camera, false)
        const target = painter.surface
        painter.push()
        painter.setTarget(surface)
        painter.clear(CLEAR)
        painter.setBlend("alpha")
        draw(painter)
        painter.pop()
        painter.setTarget(target)
        return { sprite: (surface.texture as RenderTexture).sprite, x, y }
    }

    /** Draw what is opaque of the scenery of a frame, and give the relief it has, to be drawn over. */
    #drawScenery(painter: Painter, frame: SceneFrame): ReliefModels|null {
        const { shape, look, sprites, meter, left, top } = frame
        const style = look ? arenaStyle(look.visual) : null
        const find = (key: string) => sprites.of(look!.with({ visual: arenaKey(key) }))
        if(style?.kind !== "relief"){
            const picture = style ? find(style.picture) : null
            this.#sheet.draw(painter, shape, picture, left, top, meter, coloredBy(look, 1))
            return null
        }
        const relief = this.#relief.models(painter.gpu, shape, style, look!.visual, find)
        if(relief) this.#relief.drawSolid(painter, relief, left, top, meter)
        else if(sprites.loaded) throw new Error(`The arena look "${look!.visual}" misses one of its pictures.`)
        return relief
    }

    /** Lay a layer on the ground plane over all that was drawn, whatever stands before it. */
    #drawInFront(painter: Painter, layer: Layer): void {
        painter.setBlend("alpha")
        painter.setTint(this.#plain)
        painter.setDepthTest("always")
        painter.sprite(layer.sprite, layer.x, layer.y, MARK_LIFT)
        painter.setDepthTest("nearer-or-equal")
    }

    #drawWorld(painter: Painter, frame: SceneFrame, marks: Layer): void {
        const { left, top, meter } = frame
        // THE SCENERY //
        painter.setBlend("cutout")
        const relief = frame.scenery ? this.#drawScenery(painter, frame) : null
        // WHAT IS BLENDED OVER THE SCENERY //
        if(relief) this.#relief.drawOver(painter, relief, left, top, meter)
        // THE MARKS OF THE GROUND, FAINT WHERE THE SCENERY STANDS BEFORE THEM //
        painter.setBlend("alpha")
        painter.setTint(this.#plain)
        painter.sprite(marks.sprite, marks.x, marks.y, MARK_LIFT)
        painter.push()
        painter.setDepthTest("farther")
        painter.setTint(this.#tint.set(1, 1, 1, GHOST_ALPHA))
        painter.sprite(marks.sprite, marks.x, marks.y, MARK_LIFT)
        painter.pop()
        // THE UNITS THAT ARE SOLIDS, AFTER WHAT SHOWS THROUGH, SO NOTHING OF THE GROUND SHOWS THROUGH THEM //
        for(const each of frame.standing){
            if(!each.solid) continue
            painter.setBlend(each.shown.opacity >= OPAQUE ? "cutout" : "alpha")
            drawStanding(painter, each, frame.isLit(each))
        }
        // WHO STANDS ON THE GROUND, FAINT WHERE SOMETHING STANDS BEFORE THEM //
        painter.setBlend("alpha")
        const upright = frame.standing.filter(each => !each.solid).sort((a, b) => a.depth - b.depth)
        for(const each of upright) drawStanding(painter, each, frame.isLit(each))
        painter.setDepthTest("farther")
        for(const each of upright){
            const opacity = each.shown.opacity * GHOST_ALPHA
            const faint = { ...each, shown: { ...each.shown, opacity, flash: 0 } }
            drawStanding(painter, faint, false)
        }
        painter.setDepthTest("nearer-or-equal")
    }
}
