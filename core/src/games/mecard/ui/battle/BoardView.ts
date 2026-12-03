import type { Visual } from "../../sim/base/Visual"
import type { Painter, Sprite } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"
import type { Area, Point } from "../../../../engine/math"
import { TextLayout } from "../../../../engine/text"
import type { BitmapFont } from "../../../../engine/text"
import * as Areas from "../../sim/battle/area/Areas"
import { Vector2 } from "../../sim/base/Vector2"
import { ArenaShape } from "../../sim/arena/ArenaShape"
import { Disk } from "../../sim/battle/hitbox/Disk"
import type { Indicator } from "../../sim/battle/preview/Preview"
import type { Battle } from "../../sim/battle/Battle"
import type { Unit } from "../../sim/battle/Unit"

import { BattleSight } from "./BattleSight"
import { BoardCamera, MIN_METER } from "./BoardCamera"
import { Fog } from "./Fog"
import { colorOf, NOTICE_EDGE } from "../look/colors"
import { impactDrawing } from "../look/fxDrawings"
import type { BattleScene, PlayedImpact, SceneUnit } from "./BattleScene"
import { hitboxMetrics } from "../look/hitboxMetrics"
import { modeOf, spriteReach } from "../look/spriteModes"
import type { SpriteView } from "../look/spriteModes"
import { VANISHING_SCALE } from "../look/unitDrawing"
import type { UnitSprites } from "../look/UnitSprites"
import { ARENA_SPREAD, ArenaProjection } from "./scene/arenaProjection"
import { ArenaScene } from "./scene/ArenaScene"
import { drawGrid, drawHazards, drawHoleEdges, drawOutline, INK } from "./scene/groundMarks"
import type { MarkContext } from "./scene/groundMarks"
import { drawField, drawFx, drawIndicator, drawNoticeRing, drawStrike } from "./scene/previewMarks"
import { standingUnit, stands } from "./scene/standingUnits"
import type { StandingUnit } from "./scene/standingUnits"
import { drawBody, drawLyingUnit, drawTethers } from "./scene/unitMarks"

/** How long an arrow pointing at a unit out of the room is, from its middle to its tip, in pixels. */
const MARK_SIZE = 4

/** How far from the edge of the room the middle of such an arrow lies, in pixels. */
const MARK_INSET = 7

/** How near a point must lie to the middle of an arrow to be on it, in pixels. */
const MARK_REACH = 8

/** The shadow along a side of the room the view may be moved past, as dark as it gets. */
const SCROLL_SHADOW = new Color(0.05, 0.03, 0.01, 0.6)

/** How many bands that shadow fades in, and how wide each is, in pixels. */
const SHADOW_BANDS = 6
const SHADOW_BAND = 3

/** The chevron pointing past such a side: its color, half its width, its thickness, how far in it lies. */
const CHEVRON = new Color(1, 0.93, 0.7)
const CHEVRON_SIZE = 6
const CHEVRON_THICKNESS = 2
const CHEVRON_INSET = 9

/** Half the height of a line of text, in pixels: a label is centered on its point. */
const LABEL_HALF_HEIGHT = 4

/** Added to the size of a unit that is only found by the ground it covers: it ranks after any body. */
const ZONE_RANK = 100

/** Added to the size of a unit that takes no room: it ranks after a unit of the same size standing there. */
const GROUND_RANK = 0.01

/** A rectangle of the world, in pixels. */
export interface WorldRect {
    readonly left: number
    readonly top: number
    readonly right: number
    readonly bottom: number
}

/**
 * The units to draw over the ground, in the order they overlap: those that take no room first, then each
 * one over the units farther up the arena, as a thing nearer the viewer stands over what lies behind it.
 * Those covering a zone are left out, drawn on the ground before. Units level with each other keep their
 * order.
 */
export function drawOrder(units: readonly SceneUnit[]): SceneUnit[] {
    return units
        .filter(shown => !shown.unit.zone)
        .sort((a, b) => Number(a.unit.tangible) - Number(b.unit.tangible) || a.position.y - b.position.y)
}

/**
 * The arena of the battle, drawn by its {@link ArenaView} each frame from the scene: the units where the
 * replay has them, what it shows over the arena, what it lights up, and the preview of what is hovered.
 *
 * @remarks
 * It owns no animation: the replay moves the scene, and the board only draws it. Positions and facings are
 * free. The grid on the floor marks the meters, a ruler for the eye to judge distances and reaches, and
 * nothing snaps to it.
 *
 * The arena is a scene seen by a tilted eye, rendered by {@link BoardView.prepare}; in the tactical view it
 * is a bare plan, seen by that same eye. Its camera lays the arena on the plane of the ground, in pixels of
 * the world, and a projection tells where a point of that plane shows. Words, the blows on the units, the
 * arrows to those out of view and the edges of the room are written over it.
 */
export class BoardView {


    /** The unit whose hitbox is lit as the one being planned, none when none is. */
    public chosen: Unit|null = null

    /** The unit whose hitbox is lit as the one acting, none when none is. */
    public acting: Unit|null = null

    /** The unit the pointer is over, in the arena or in the panels, its hitbox lit, none when none. */
    public highlighted: Unit|null = null

    /** What the action hovered would do, drawn over the arena, none when nothing is hovered. */
    public indicators: readonly Indicator[] = []

    /** Is the arena drawn as a plan: no scenery, no picture, each body as its disc? */
    public tactical = false

    /** The look of the ground of the place, for an arena that has none of its own, none for flat colors. */
    public ground: Visual|null = null

    /** What the players see: what it does not show is neither drawn nor clicked. All shows until updated. */
    public readonly sight = new BattleSight()

    /** The fog of war laid over the ground, prepared before each frame from what is seen. */
    public readonly fog = new Fog()

    /** What part of the arena shows, and how close: all of it unless it is too large to read. */
    public readonly camera = new BoardCamera()

    constructor(
        font: BitmapFont, white: Sprite,

        /** What it draws of the battle. */
        public readonly scene: BattleScene,

        /** The pictures of the units, drawn over their body once loaded. */
        public readonly sprites: UnitSprites,
    ){
        this.#text = new TextLayout(font, 1)
        this.#white = white
    }


    /**
     * Lay the arena of a battle in a rectangle of the world, as its camera says. That battle is the one drawn
     * from then on. Fitting the same rectangle again changes nothing the camera did not.
     *
     * @param clear - The part of the rectangle nothing lies over, where the chevrons of its edges and the
     * marks of the units out of view are drawn: all of it by default.
     */
    public fit(battle: Battle, room: WorldRect, clear: WorldRect = room): void {
        this.#clear = {
            left: Math.max(room.left, clear.left), top: Math.max(room.top, clear.top),
            right: Math.min(room.right, clear.right), bottom: Math.min(room.bottom, clear.bottom),
        }
        const { width, height } = battle.arena
        const { meter, left, top } = this.camera.layout(battle.arena, room, ARENA_SPREAD)
        this.#battle = battle
        this.#meter = meter
        this.#size = { width, height }
        this.#left = left
        this.#top = top
        this.#room = room
    }

    /** Free the textures and models of its scene and its fog: they are made again if it is drawn again. */
    public dispose(): void {
        this.#arena.dispose()
        this.fog.dispose()
    }

    /** How many pixels a meter takes, as last fitted. */
    public get meter(): number { return this.#meter }

    /** The pixels a meter takes once no zoom is on its way: what a picture kept over the arena is made at. */
    public get settledMeter(): number { return this.camera.settledMeter }

    /** Where the point (0, 0) of the arena shows, in pixels of the world, as last fitted. */
    public get origin(): Point {
        return this.#projection.toScreen(this.#left, this.#top)
    }

    /** The rectangle around the ground of the arena that shows, in pixels of the world, as last fitted. */
    public get terrain(): Area {
        let { left, top, right, bottom } = this.#outline()
        const room = this.#room
        if(room){
            left = Math.max(left, room.left)
            top = Math.max(top, room.top)
            right = Math.min(right, room.right)
            bottom = Math.min(bottom, room.bottom)
        }
        return { x: left, y: top, width: right - left, height: bottom - top }
    }

    /** Does a point of the world show: those of the room do, all before any was fitted. */
    public shows({ x, y }: Point): boolean {
        const room = this.#room
        if(!room) return true
        return x >= room.left && x <= room.right && y >= room.top && y <= room.bottom
    }

    /** The point of the plane of the ground that shows at a point of the world. */
    public groundAt({ x, y }: Point): Point {
        return this.#projection.toGround(x, y)
    }

    /** A rectangle of the plane of the ground that shows whole within a rectangle of the world. */
    public groundWithin({ left, top, right, bottom }: WorldRect): WorldRect {
        const projection = this.#projection
        const corners = [
            projection.toGround(left, top), projection.toGround(right, top),
            projection.toGround(right, bottom), projection.toGround(left, bottom),
        ]
        const [far, farRight, nearRight, near] = corners
        return {
            left: Math.max(far.x, near.x), top: far.y,
            right: Math.min(farRight.x, nearRight.x), bottom: near.y,
        }
    }

    /** The unit whose mark on the edge of the room lies under a point of the world, none when none does. */
    public markAt(x: number, y: number): Unit|null {
        return this.#edgeMarks().find(mark => Math.hypot(x - mark.x, y - mark.y) <= MARK_REACH)?.unit ?? null
    }

    /** Where a unit stands on the ground, in pixels of the world. */
    public positionOf(unit: Unit): Point {
        return this.#screenOf(this.scene.of(unit)?.position ?? unit.position)
    }

    /**
     * Where the hearts of a unit lie in the world, in its pixels: the middle of their bottom edge, just
     * over the unit. The interface draws them there.
     */
    public heartsAnchor(unit: Unit): readonly [number, number] {
        const shown = this.scene.of(unit)
        const pose = {
            position: shown?.position ?? unit.position, direction: shown?.direction ?? unit.direction,
        }
        const at = this.#screenOf(pose.position)
        const scale = this.#projection.scaleAt(this.#top + pose.position.y * this.#meter)
        const sprite = this.tactical ? null : this.sprites.of(unit.sprite)
        if(sprite){
            const standing = shown ? this.#standingOf(shown) : null
            if(standing) return [at.x, standing.bounds.top - 1]
            const look = this.sprites.look(unit.sprite)
            const mode = modeOf(look, unit.hitbox)
            const reach = spriteReach(sprite, mode, look, hitboxMetrics(unit.hitbox, pose), this.#view())
            return [at.x, at.y - reach * scale - 1]
        }
        const radius = unit.radius * this.#meter * (unit.vanishing ? VANISHING_SCALE : 1)
        return [at.x, at.y - radius * scale - 1]
    }

    /** Where the middle of the top edge of what lies under a unit, its statuses, is, in world pixels. */
    public feetAnchor(unit: Unit): readonly [number, number] {
        const [cx, cy] = this.#pixels(this.scene.of(unit)?.position ?? unit.position)
        const below = cy + unit.radius * this.#meter * (unit.vanishing ? VANISHING_SCALE : 1) + 1
        const { x, y } = this.#projection.toScreen(cx, below)
        return [x, y]
    }

    /**
     * The living unit lying under a point of the world, none when none does. The pictures standing are found
     * first, the nearest to the eye winning. Else any unit, by the ground it covers: where several lie
     * there, the body that is hit first wins, the smallest of them, so what lies under a unit never hides it;
     * a ground covered only by the zone of a unit comes last. None lies under a point that does not show.
     */
    public unitAt(x: number, y: number): Unit|null {
        if(!this.shows({ x, y })) return null
        const living = this.scene.living.filter(({ unit }) => this.sight.seen(unit))
        // THE PICTURES STANDING //
        let nearest: StandingUnit|null = null
        for(const shown of living){
            const standing = this.#standingOf(shown)
            if(!standing) continue
            const { left, top, right, bottom } = standing.bounds
            if(x < left || x > right || y < top || y > bottom) continue
            if(!nearest || standing.depth >= nearest.depth) nearest = standing
        }
        if(nearest) return nearest.shown.unit
        // THE GROUND //
        const meter = this.#meter
        const ground = this.#projection.toGround(x, y)
        const at = new Vector2((ground.x - this.#left) / meter, (ground.y - this.#top) / meter)
        let found: Unit|null = null
        let best = Infinity
        for(const shown of living){
            const { unit } = shown
            const pose = { position: at, direction: shown.direction }
            const onBody = unit.hitbox.gapToDisk(shown, new Disk(1 / meter), pose) <= 0
            const onZone = unit.zone !== null && Areas.checkPoint(unit.zone, at)
            if(!onBody && !onZone) continue
            // A body lying on the ground comes after one standing, of the same size.
            const rank = (onBody ? 0 : ZONE_RANK) + unit.radius + (unit.tangible ? 0 : GROUND_RANK)
            if(rank <= best){
                best = rank
                found = unit
            }
        }
        return found
    }

    /**
     * Render the scene of the arena into its texture, before anything of the frame is drawn.
     *
     * @param painter - One with no transform and no clip, given back its target.
     */
    public prepare(painter: Painter): void {
        const battle = this.#battle
        const room = this.#room
        if(!battle || !room) return
        const shape = battle.arena.shape ?? this.#boxOf(battle.arena.width, battle.arena.height)
        if(!shape) return
        const showing = this.#showing()
        painter.push()
        // The shapes are cut from the white of the font texture, so they batch with the letters.
        painter.setWhitePixel(this.#white)
        this.#arena.render(painter, {
            shape, room,
            scenery: !this.tactical,
            look: battle.arena.look ?? this.ground,
            meter: this.#meter, left: this.#left, top: this.#top,
            projection: this.#projection,
            sprites: this.sprites,
            standing: showing.flatMap(shown => this.#standingOf(shown) ?? []),
            isLit: each => this.#isLit(each.shown.unit),
            drawMarks: marks => this.#drawGround(marks, battle, showing),
            drawPreviews: layer => this.#drawPreviews(layer, battle),
        })
        painter.pop()
    }

    /** Draw the arena of the battle last fitted and what is shown over it, nothing before any was. */
    public draw(painter: Painter): void {
        const battle = this.#battle
        if(!battle) return
        // Pushed, so the tint left by the last unit does not color whatever the frame draws next.
        painter.push()
        painter.setWhitePixel(this.#white)
        const room = this.#room
        // An arena may reach past its room, where nothing of it shows.
        if(room){
            painter.clip(room.left, room.top, room.right - room.left, room.bottom - room.top)
        }
        if(room) this.#arena.draw(painter, room)
        this.#drawOver(painter, this.#showing())
        this.#drawScrollEdges(painter)
        this.#drawEdgeMarks(painter)
        painter.pop()
    }


    readonly #text: TextLayout
    readonly #white: Sprite
    readonly #faded = new Color()
    readonly #arena = new ArenaScene()

    /** The battle the arena was last fitted to, none before it was. */
    #battle: Battle|null = null

    /** The shapes of the plain arenas drawn, by size. */
    readonly #boxes = new Map<string, ArenaShape|null>()

    /** How many pixels a meter takes. */
    #meter = MIN_METER

    /** Where the top left corner of the arena lies on the plane of the ground, in pixels of the world. */
    #left = 0
    #top = 0

    /** The size of the arena fitted, in meters. */
    #size = { width: 0, height: 0 }

    /** The rectangle the arena was last fitted in, none before. */
    #room: WorldRect|null = null

    /** The part of that rectangle nothing lies over, none before. */
    #clear: WorldRect|null = null

    /** How the ground shows: straight down before any room was fitted. */
    get #projection(): ArenaProjection {
        const room = this.#room
        if(!room) return ArenaProjection.flat({ left: 0, top: 0, right: 0, bottom: 0 })
        return ArenaProjection.tilted(room)
    }

    /** The rectangle of the world around the box of the arena as it shows. */
    #outline(): WorldRect {
        const { width, height } = this.#size
        const projection = this.#projection
        const right = this.#left + width * this.#meter
        const bottom = this.#top + height * this.#meter
        const corners = [
            projection.toScreen(this.#left, this.#top), projection.toScreen(right, this.#top),
            projection.toScreen(right, bottom), projection.toScreen(this.#left, bottom),
        ]
        const across = corners.map(corner => corner.x)
        const down = corners.map(corner => corner.y)
        return {
            left: Math.min(...across), top: Math.min(...down),
            right: Math.max(...across), bottom: Math.max(...down),
        }
    }

    /** The units of the scene that show, as seen: faded as one goes out of sight, lit as it comes back. */
    #showing(): SceneUnit[] {
        return this.scene.living.map(shown => {
            const opacity = this.sight.opacity(shown.unit) * shown.opacity
            const flash = Math.max(shown.flash, this.sight.flash(shown.unit))
            return opacity === shown.opacity && flash === shown.flash ? shown : { ...shown, opacity, flash }
        }).filter(shown => shown.opacity > 0)
    }

    /** A unit as it stands in the scene, none for one lying on the ground, and in the tactical view. */
    #standingOf(shown: SceneUnit): StandingUnit|null {
        if(this.tactical) return null
        return standingUnit(shown, this.sprites, {
            meter: this.#meter, left: this.#left, top: this.#top, projection: this.#projection,
        })
    }

    /**
     * What lies on the ground, flat on its plane: the grid, the hazards, the fog, the shades and hitboxes,
     * the ties, the pictures lying there and the blows.
     */
    #drawGround(painter: Painter, battle: Battle, showing: readonly SceneUnit[]): void {
        const context = this.#markContext()
        painter.setBlend("alpha")
        drawGrid(painter, battle, context)
        drawHazards(painter, showing, context)
        // Over the ground, under whoever stands on it.
        painter.setBlend("alpha")
        this.fog.draw(painter, this.#left, this.#top, this.#meter)
        painter.setBlend("cutout")
        if(this.tactical) drawOutline(painter, battle, context)
        drawHoleEdges(painter, battle, context)
        // THE SHADES AND THE HITBOXES, UNDER THE PICTURES //
        const ordered = drawOrder(showing)
        this.#clipToArena(painter, battle)
        for(const shown of ordered) drawBody(painter, shown, context)
        drawTethers(painter, shown => this.sight.seen(shown.unit), context)
        painter.pop()
        if(!this.tactical){
            for(const shown of ordered){
                const { sprite } = shown.unit
                if(this.sprites.of(sprite) && !stands(shown, this.sprites.look(sprite))){
                    drawLyingUnit(painter, shown, context)
                }
            }
        }
        // THE BLOWS STAY IN THE ARENA: A REACH WIDER THAN IT IS CUT AT ITS WALLS //
        this.#clipToArena(painter, battle)
        for(const strike of this.scene.strikes) drawStrike(painter, strike, context)
        painter.setBlend("cutout")
        painter.pop()
    }

    /** What is previewed, flat on the plane of the ground: the sight, the indicators, the notice ring. */
    #drawPreviews(painter: Painter, battle: Battle): void {
        const context = this.#markContext()
        // WHAT IS SHOWN OVER THE ARENA STAYS IN IT: A REACH WIDER THAN IT IS CUT AT ITS WALLS //
        this.#clipToArena(painter, battle)
        const unit = this.highlighted
        const field = unit ? this.sight.fieldOf(unit) : undefined
        const eye = unit ? this.scene.sight?.of(unit) : undefined
        if(field && eye) drawField(painter, field, eye.sightAngle >= 360, context)
        for(const indicator of this.scene.indicators) drawIndicator(painter, indicator, context)
        for(const indicator of this.indicators) drawIndicator(painter, indicator, context)
        const noticed = this.#noticed()
        if(noticed) drawNoticeRing(painter, noticed.shown, context)
        painter.setBlend("cutout")
        painter.pop()
    }

    /** What the marks of the ground are drawn with. */
    #markContext(): MarkContext {
        return {
            scene: this.scene, sprites: this.sprites, meter: this.#meter, left: this.#left, top: this.#top,
            tactical: this.tactical, view: this.#view(), isLit: unit => this.#isLit(unit),
        }
    }

    /** Push a state of the painter that blends and cuts at the walls of the arena, to be popped after. */
    #clipToArena(painter: Painter, battle: Battle): void {
        const { width, height } = battle.arena
        painter.push()
        painter.clip(this.#left, this.#top, width * this.#meter, height * this.#meter)
        painter.setBlend("alpha")
    }

    /** What is over the arena, upright:the blows on the units, the words, the initials for no picture. */
    #drawOver(painter: Painter, showing: readonly SceneUnit[]): void {
        painter.setBlend("alpha")
        for(const impact of this.scene.impacts){
            if(this.sight.seen(impact.unit)) this.#drawImpact(painter, impact)
        }
        if(!this.tactical){
            painter.setBlend("cutout")
            painter.setTint(INK)
            for(const { unit, position } of showing){
                if(unit.zone || this.sprites.of(unit.sprite)) continue
                const { x, y } = this.#screenOf(position)
                this.#text.draw(painter, unit.name.slice(0, 1), Math.round(x) - 1, Math.round(y) - 4)
            }
        }
        painter.setBlend("alpha")
        for(const indicator of [...this.scene.indicators, ...this.indicators]){
            if(indicator.kind !== "label") continue
            const { r, g, b, a } = indicator.color
            painter.setTint(this.#faded.set(r, g, b, a))
            const { x, y } = this.#screenOf(indicator.at)
            const left = Math.round(x - this.#text.widthOf(indicator.text) / 2)
            this.#text.draw(painter, indicator.text, left, Math.round(y - LABEL_HALF_HEIGHT))
        }
        const noticed = this.#noticed()
        if(noticed){
            const { shown, word } = noticed
            const { x, y } = this.#screenOf(shown.position)
            const radius = shown.unit.radius * this.#meter + 2
            const left = Math.round(x - this.#text.widthOf(word) / 2)
            painter.setTint(NOTICE_EDGE)
            this.#text.draw(painter, word, left, Math.round(y - radius - 2 * LABEL_HALF_HEIGHT - 2))
        }
        painter.setBlend("cutout")
    }

    /** What is about to act, and the word said of it, none when nothing seen is. */
    #noticed(): { shown: SceneUnit, word: string }|null {
        const notice = this.scene.notice
        const shown = notice ? this.scene.of(notice.unit) : undefined
        if(!notice || !shown || !this.sight.seen(notice.unit)) return null
        return { shown, word: notice.word }
    }

    /** The picture of an impact on a unit it landed on, facing the eye, at the height of its body. */
    #drawImpact(painter: Painter, impact: PlayedImpact): void {
        const { shown } = impact
        const { at: landed, forward, scale, share } = impact
        const drawing = impactDrawing(shown.animation, landed, forward, scale, shown.sprite, share)
        const projection = this.#projection
        // The bodies of the plan lie flat, so do the blows on them.
        const raised = this.tactical ? 0 : impact.unit.radius * this.#meter
        const base = this.#top + impact.at.y * this.#meter
        drawFx(painter, shown, drawing, {
            meter: this.#meter * projection.scaleAt(base, raised),
            pixels: point => {
                const [x, y] = this.#pixels(point)
                const at = projection.toScreen(x, y, raised)
                return [at.x, at.y]
            },
        })
    }

    /**
     * Where the units that show to the players, may be aimed at and stand out of the room are pointed at: a
     * mark on the edge of what is clear of the room, and the way it points.
     */
    #edgeMarks(): { unit: Unit, x: number, y: number, way: Vector2 }[] {
        const room = this.#clear
        if(!room) return []
        return this.scene.living.flatMap(({ unit }) => {
            if(!unit.targetable || !this.sight.seen(unit)) return []
            const at = this.positionOf(unit)
            if(this.shows(at)) return []
            const x = Math.min(room.right - MARK_INSET, Math.max(room.left + MARK_INSET, at.x))
            const y = Math.min(room.bottom - MARK_INSET, Math.max(room.top + MARK_INSET, at.y))
            const way = new Vector2(at.x - x, at.y - y).normalized ?? Vector2.UP
            return [{ unit, x, y, way }]
        })
    }

    /** Draw an arrow of the color of its team for each mark of the edge, over a darker one. */
    #drawEdgeMarks(painter: Painter): void {
        painter.setBlend("alpha")
        for(const { unit, x, y, way } of this.#edgeMarks()){
            const arrow = (size: number): void => {
                const side = way.right.times(size)
                const back = way.times(-size)
                painter.triangle(
                    x + way.x * size, y + way.y * size,
                    x + back.x + side.x, y + back.y + side.y,
                    x + back.x - side.x, y + back.y - side.y,
                )
            }
            painter.setTint(INK)
            arrow(MARK_SIZE + 1.5)
            const { r, g, b } = colorOf(unit)
            painter.setTint(this.#faded.set(r, g, b, 1))
            arrow(MARK_SIZE)
        }
        painter.setBlend("cutout")
    }

    /**
     * The view may be moved toward a side the arena goes on past. Past the room, a shadow lies along its
     * edge, darker toward it, under whatever lies over the room. Past what is clear of the room, a chevron in
     * the middle of that edge points out.
     */
    #drawScrollEdges(painter: Painter): void {
        const room = this.#room
        const clear = this.#clear
        if(!room || !clear) return
        painter.setBlend("alpha")
        const arena = this.#outline()
        const past = (rect: WorldRect) => ({
            left: arena.left < rect.left, top: arena.top < rect.top,
            right: arena.right > rect.right, bottom: arena.bottom > rect.bottom,
        })
        // SHADOWS //
        const shaded = past(room)
        const { left, top, right, bottom } = room
        for(const { shown, way } of [
            { shown: shaded.left, way: Vector2.LEFT },
            { shown: shaded.right, way: Vector2.RIGHT },
            { shown: shaded.top, way: Vector2.UP },
            { shown: shaded.bottom, way: Vector2.DOWN },
        ]){
            if(!shown) continue
            for(let band = 0; band < SHADOW_BANDS; band++){
                const { r, g, b, a } = SCROLL_SHADOW
                painter.setTint(this.#faded.set(r, g, b, a * (1 - band / SHADOW_BANDS)))
                const near = band * SHADOW_BAND
                if(way.x !== 0){
                    const from = way.x < 0 ? left + near : right - near - SHADOW_BAND
                    painter.rect(from, top, SHADOW_BAND, bottom - top)
                } else {
                    const from = way.y < 0 ? top + near : bottom - near - SHADOW_BAND
                    painter.rect(left, from, right - left, SHADOW_BAND)
                }
            }
        }
        // CHEVRONS //
        const pointed = past(clear)
        const across = (clear.left + clear.right) / 2
        const down = (clear.top + clear.bottom) / 2
        for(const { shown, way, x, y } of [
            { shown: pointed.left, way: Vector2.LEFT, x: clear.left, y: down },
            { shown: pointed.right, way: Vector2.RIGHT, x: clear.right, y: down },
            { shown: pointed.top, way: Vector2.UP, x: across, y: clear.top },
            { shown: pointed.bottom, way: Vector2.DOWN, x: across, y: clear.bottom },
        ]){
            if(!shown) continue
            const cx = x - way.x * CHEVRON_INSET
            const cy = y - way.y * CHEVRON_INSET
            const side = way.right.times(CHEVRON_SIZE)
            const half = way.times(CHEVRON_SIZE / 2)
            const points = [
                { x: cx - half.x + side.x, y: cy - half.y + side.y },
                { x: cx + half.x, y: cy + half.y },
                { x: cx - half.x - side.x, y: cy - half.y - side.y },
            ]
            painter.setTint(INK)
            painter.multiLine(points, CHEVRON_THICKNESS + 2)
            painter.setTint(CHEVRON)
            painter.multiLine(points, CHEVRON_THICKNESS)
        }
        painter.setBlend("cutout")
    }

    /**
     * The shape of a plain arena, its box, kept by size so its grid is bent once; none for a box no shape
     * holds.
     */
    #boxOf(width: number, height: number): ArenaShape|null {
        const key = `${width}×${height}`
        let box = this.#boxes.get(key)
        if(box === undefined){
            const corners = [
                new Vector2(0, 0), new Vector2(width, 0), new Vector2(width, height), new Vector2(0, height),
            ]
            try {
                box = new ArenaShape({ points: corners.map(at => ({ at })) })
            } catch{
                box = null
            }
            this.#boxes.set(key, box)
        }
        return box
    }

    /** Is a unit planned, acting or hovered: lit, its hitbox and its sprite outlined? */
    #isLit(unit: Unit): boolean {
        return unit === this.chosen || unit === this.acting || unit === this.highlighted
    }

    /** Where the arena lies on the plane of the ground, for the pictures to be drawn on it. */
    #view(): SpriteView {
        return { meter: this.#meter, pixels: point => this.#pixels(point) }
    }

    /** Where a point of the arena shows, in pixels of the world. */
    #screenOf(point: Vector2): Point {
        const [x, y] = this.#pixels(point)
        return this.#projection.toScreen(x, y)
    }

    /** A point of the arena on the plane of the ground, in pixels of the world. */
    #pixels(point: Vector2): [number, number] {
        return [this.#left + point.x * this.#meter, this.#top + point.y * this.#meter]
    }
}
