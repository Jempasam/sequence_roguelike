import type { Painter } from "../../../../engine/gpu"
import type { InputFrame } from "../../../../engine/input"
import { Color } from "../../../../engine/math"
import type { Wood } from "../look/wood"
import type { Area, Point } from "../../../../engine/math"
import type { AmbientUnit } from "../travel/ambient/AmbientContext"
import { AnimationChain, Box, Button, FrameClock, Image, instant, NineSlice, Panel } from "../../../../engine/ui"
import type { UiAnimation, Layer, Theme, UiRoot } from "../../../../engine/ui"
import type { Text } from "../../../../semantic"
import { Scope } from "../../../../lifetime"
import { eventText } from "../../sim/battle/events"
import { NOTE_COLOR } from "../../sim/battle/previewColors"
import type { Indicator } from "../../sim/battle/preview/Preview"
import type { Previewable } from "../../sim/battle/preview/Previewable"
import type { Battle, Phase } from "../../sim/battle/Battle"
import { STEP_DISABLED } from "../../sim/battle/mecanic/step/signals"
import type { Team } from "../../sim/battle/Team"
import type { Unit } from "../../sim/battle/Unit"
import type { Process } from "../../sim/process/Process"
import type { Card } from "../../sim/card/Card"
import { CardChain } from "../../sim/card/CardChain"
import type { RootPreview } from "../../sim/card/CardChain"

import { BattleAnimations } from "./BattleAnimations"
import { forwardAround } from "../forward/around"
import type { Holds } from "../forward/around"
import type { AnyObservable } from "../forward/Forwarded"
import { battleForwardables } from "../forward/forwardables"
import type { Forwarded } from "../forward/Forwarded"
import { PlayControl } from "../hud/PlayControl"
import { CONTROLS_FRAME, PlayControlView } from "../hud/PlayControlView"
import { BattleScene } from "./BattleScene"
import { ArenaView } from "./ArenaView"
import { groundOf } from "./arenaGrounds"
import type { Visual } from "../../sim/base/Visual"
import { BrownBackdrop } from "./BrownBackdrop"
import { BoardView } from "./BoardView"
import { BoardCameraInput } from "./BoardCameraInput"
import { Draft } from "./Draft"
import { Hud } from "./Hud"
import { NO_PREVIEW } from "./Hud"
import type { HudHost, Mode } from "./Hud"
import { GAP, MARGIN } from "../hud/BattleGrid"
import type { UiRect } from "../hud/BattleGrid"
import { PHASE_STRIP_HEIGHT, PhaseStrip } from "../hud/PhaseStrip"
import type { PhaseStep } from "../hud/PhaseStrip"
import { isLargeArena } from "./BoardCamera"
import type { ShownStatus } from "./BattleScene"
import { ArenaHearts } from "../hud/ArenaHearts"
import { StatusList } from "../hud/StatusList"
import { Detail } from "../hud/Detail"
import { DetailTooltip } from "../hud/DetailTooltip"
import { DIM_TEXT } from "../look/theme"
import { resolveFx } from "../look/FxSprites"
import type { UnitSprites } from "../look/UnitSprites"
import type { UiSoundLink } from "../sound/UiSoundLink"
import type { BattleAnchors } from "../particles/ParticleContext"
import { CARTE } from "../../sim/base/keywords"

/** The frame behind the button of the tactical view while it is on. */
const TACTICAL_ON = new Color(0.45, 0.38, 0.15, 0.9)

/** How many lines of the log are kept. */
const LOG_SIZE = 40

/**
 * What the pointer is over that has a preview: a root of a chain, a card of the hand, or a thing a unit
 * carries, a status, a process, a usable or an item, which may have none.
 */
type Hovered =
    | { readonly unit: Unit, readonly index: number, readonly shown?: Card }
    | { readonly card: Card }
    | { readonly unit: Unit, readonly thing: Partial<Previewable> }

/**
 * Who starts the round: the players, from the screen; another, once the players said they are ready, the
 * screen still drawing the rounds, for a game it is the host of; another, once the players said they are
 * ready; or another, whatever the players say.
 */
export type RoundLock = "launch"|"gather"|"ready"|"waiting"

/** What the players may not do on the screen, the rest being theirs. */
export interface BattleLocks {
    /** May they not plan a unit? Asked anew at each round, the units of a battle loaded being new. */
    isLocked(unit: Unit): boolean

    readonly round: RoundLock
}

/** Nothing locked: the players play the battle. */
export const NO_BATTLE_LOCKS: BattleLocks = { isLocked: () => false, round: "launch" }

/** Everything locked: the players only watch. */
export const ALL_BATTLE_LOCKS: BattleLocks = { isLocked: () => true, round: "waiting" }

/** What a screen is built with, besides what it shows. */
export interface BattleScreenOptions {
    readonly theme: Theme

    /** Where a point of the interface, in virtual pixels, lies in the world, in its pixels. */
    toWorld(x: number, y: number): readonly [number, number]

    /** Where a point of the world, in its pixels, lies in the interface, in virtual pixels. */
    toUi(x: number, y: number): readonly [number, number]

    /** The pictures of the units, drawn on the board and in the panels once loaded. */
    readonly sprites: UnitSprites

    /** What the players may not do, nothing by default. */
    readonly locks?: BattleLocks

    /** What tells the speakers a unit of the arena is hovered or clicked, none when there is no sound. */
    readonly sounds?: UiSoundLink|null

    /** What is told as the animations of the battle play, none when nothing listens. */
    readonly forwarded?: Forwarded|null

    /** How deep the run went. */
    depth(): number

    /** The color of the place of the battle, the hue of the wood of the panels, none for plain wood. */
    placeColor?(): Color|null

    /** The look of the ground of the place, for an arena with none of its own, a default one when untold. */
    ground?(): Visual

    /** The battle shown is over, and was shown to its end. */
    over(battle: Battle): void

    /** The players said they are ready, their chains committed, for another to start the round. */
    ready?(): void

    /** Tell the players something went wrong. */
    report(text: string): void
}

/**
 * The phase of combat on the screen: one battle, its arena over the whole screen, panels over it. Between
 * the rounds, the players put a chain together for each of their units; the bots have planned theirs, and
 * show it. Then the round is played out at once, and shown back from what the battle told, slow enough to
 * follow, before the next one starts and draws, shown the same way.
 *
 * @remarks
 * The board and the panels draw the scene, which what the screen plays moves on, never the battle, ahead of
 * it. What the battle tells goes on its {@link AnimationChain}, one thing after the other, and so does each
 * change of phase: the next one comes once the round before was shown.
 *
 * What the players may not do is told by its {@link BattleLocks}. While the round is not theirs to launch,
 * it never moves the battle on itself: another does, and it shows what it is told.
 */
export class BattleScreen implements HudHost {


    public mode: Mode = "planning"
    public readonly drafts = new Map<Unit, Draft>()
    /** The unit the panels follow: the chain, the statuses, the draft. It may move while a round plays. */
    public active: Unit|null = null
    /** The unit the player selected: lit on the arena in the preparation, and back to active when the round ends. */
    #chosen: Unit|null = null
    public readonly log: Text[] = []
    public warning: Text|null = null

    /** The battle as it is shown, behind the battle itself while a round plays back. */
    public readonly scene = new BattleScene()

    /** What it plays what the battle tells on, one thing after the other. */
    public readonly animations: AnimationChain

    public readonly sprites: UnitSprites

    /** The battle shown. */
    public get engine(): Battle { return this.#engine }

    /** Show another battle in place of this one, what was going on dropped. */
    public set engine(battle: Battle){
        this.#unregisterObservers()
        this.#stopAnimations()
        this.#engine = battle
        this.#read = 0
        this.log.length = 0
        this.#registerObservers()
        this.animations.add(instant(() => this.#fill()))
    }

    public get battle(): Battle { return this.#engine }

    /** What the players may not do. */
    public get locks(): BattleLocks { return this.#locks }

    public set locks(locks: BattleLocks){
        this.#locks = locks
        if(this.mode === "planning") this.#openDrafts()
        this.refresh()
    }

    /** The unit the pointer is over: in the panels first, else in the arena, none when none. */
    public get highlighted(): Unit|null {
        return this.#panelUnit ?? this.#arenaUnit
    }

    /**
     * The team of the players of the battle, whose chains it sees whole: that of the first unit they plan,
     * else of the first one anyone plans.
     */
    public get viewpoint(): Team {
        const battle = this.#engine
        const planned = battle.units.filter(unit => unit.controller === "player")
        const unit = planned.find(each => !this.#locks.isLocked(each)) ?? planned[0]
        const team = unit?.team ?? battle.teams[0]
        if(!team) throw new Error("A battle with no team has no viewpoint.")
        return team
    }

    public get depth(): number { return this.options.depth() }

    /** The wood of the panels, in the hue of the place of the battle when it says one, none before it is loaded. */
    public get wood(): Wood|null {
        const color = this.options.placeColor?.()
        const wood = this.sprites.wood
        return wood && color ? wood.tinted(color) : wood
    }

    /** May the players still launch the round, or say they are ready? */
    public get launchable(): boolean {
        return this.#locks.round !== "waiting" && !this.#ready && !this.#launched
    }

    /** May the round being shown be skipped? Showing it back is local: whoever watches may, whoever plays or not. */
    public get skippable(): boolean {
        return this.#drives || this.mode === "playing"
    }

    /** Does this screen drive the battle itself, rather than show one another drives? */
    get #drives(): boolean {
        return this.#locks.round === "launch" || this.#locks.round === "gather"
    }

    /** Where skipping goes: the draw of the next round, the preparation after it, or the end of the battle. */
    public get skipTarget(): "draw"|"preparation"|"end" {
        const { phase } = this.#engine
        return phase === "over" ? "end" : phase === "preparation" ? "preparation" : "draw"
    }

    /** Does the button of the round only say the players are ready? */
    public get saysReady(): boolean {
        return this.#locks.round !== "launch"
    }

    constructor(
        /** The interface the screen lays its panels in. */
        public readonly ui: UiRoot,

        engine: Battle,

        public readonly options: BattleScreenOptions,
    ){
        const { theme, sprites } = options
        this.sprites = sprites
        this.#engine = engine
        this.#locks = options.locks ?? NO_BATTLE_LOCKS
        this.animations = new AnimationChain(error => options.report(String(error)))
        this.#playControl = new PlayControl(this.#clock)
        this.#battleAnimations = new BattleAnimations(
            this.scene, this.animations, this.#clock, this.#playControl,
        )
        this.#battleAnimations.resolveFx = (visual, target) => {
            return resolveFx(sprites, visual, target ? sprites.look(target.sprite).tags : [])
        }
        // Not told by being ready: the players still are when the next round draws.
        this.#battleAnimations.animates = unit => {
            return !this.#locks.isLocked(unit) && unit.team === this.viewpoint && unit.controller === "player"
        }
        this.#battleAnimations.shows = unit => this.#board.sight.seen(unit)
        this.#battleAnimations.onSelect = unit => {
            this.active = unit
            // While a round plays, the arena lights the unit acting: the selection is not touched.
            if(this.mode !== "playing"){
                this.#chosen = unit
                this.#board.chosen = unit
            }
            // Wherever a hand took the view, it goes after what is selected again.
            this.#board.camera.resume()
            this.#hud.follow(unit)
        }
        this.#board =new BoardView(theme.font, theme.white, this.scene, sprites)
        this.#cameraInput = new BoardCameraInput(this.#board, unit => {
            this.options.sounds?.press()
            this.#choose(unit)
            // Picked on the arena, it shows already: the view stays where it is.
            this.#followed = unit
            this.#board.camera.hold()
        })
        // Made before the panels, so they lie over it, and the hearts between.
        const floor = ui.addLayer("battle-floor")
        this.#arenaView = new ArenaView(theme, this.#board, sprites)
        // Under the arena, over the whole screen: very dark brown where nothing else lies.
        floor.content.add(new BrownBackdrop(theme, () => options.placeColor?.() ?? null), { x: "stretch", y: "stretch" })
        floor.content.add(this.#arenaView, { x: "stretch", y: "stretch" })
        const arena = ui.addLayer("battle-arena")
        this.#arenaHearts = new ArenaHearts(theme, arena, sprites, (unit, _heart, over) => {
            this.hoverUnit(unit, over)
        }, (unit, process, over) => this.#hoverProcess(unit, process, over),
        (unit, status, over) => this.#hoverStatus(unit, status, over))
        const main = ui.addLayer("battle", { texture: true })
        // Over the panels, kept from one build of them to the next, and laid over the arena by each frame.
        const controls = ui.addLayer("battle-controls")
        // Over everything, so the bubbles of the details lie over the panels and the controls.
        this.#tooltip = new DetailTooltip(ui, ui.addLayer("battle-tooltip"), theme, {
            color: DIM_TEXT, paper: () => sprites.paper,
        })
        this.#hud = new Hud(
            theme, main, this, () => ({ width: ui.width, height: ui.height }), this.#tooltip.hearLink,
        )
        // At the top middle: the steps of the round, its button under them, then the controls.
        this.#phases = new PhaseStrip(theme)
        controls.content.add(this.#phases, { x: "center", y: "start", offsetY: MARGIN })
        this.#controlsView = new PlayControlView(theme, this.#playControl)
        this.#controlsRow.add(this.#controlsView)
        this.#tactical = this.#tacticalButton()
        this.#controlsRow.add(this.#tactical)
        controls.content.add(this.#controlsRow, { x: "center", y: "start", offsetY: this.#controlsTop })
        this.#statusList = new StatusList(theme, controls, sprites, (unit, status, over) => {
            this.#hoverStatus(unit, status, over)
        }, (unit, process, over) => this.#hoverProcess(unit, process, over))
        this.#layers = [floor, arena, main, controls]
        this.#connectInputs()
        this.#registerObservers()
        this.animations.add(instant(() => this.#fill()))
        sprites.whenLoaded(() => {
            this.#showTactical()
            this.refresh()
        })
    }


    /** Are its panels shown? Its host hides them between the battles, and draws no frame of it then. */
    public get visible(): boolean { return this.#layers[0].content.visible }

    public set visible(visible: boolean){
        for(const layer of this.#layers) layer.content.visible = visible
    }

    /** The battle whose arena is shown, none while the screen is hidden. */
    public get shownBattle(): Battle|null {
        return this.visible ? this.#engine : null
    }

    /** Is the arena of the battle shown laid out and fitted to it? */
    public get arenaSettled(): boolean {
        return this.visible && this.#arenaRoom !== null && this.#fitted === this.#engine
    }

    /** Where the point (0, 0) of the arena lies in the interface, none while it is not settled. */
    public get arenaOrigin(): Point|null {
        const room = this.#arenaRoom
        if(!room || !this.arenaSettled) return null
        const { x, y } = this.#board.origin
        return { x: room.left + x, y: room.top + y }
    }

    /** The ground of the arena shown, in the interface, none while it is not settled. */
    public get terrain(): Area|null {
        const room = this.#arenaRoom
        if(!room || !this.arenaSettled) return null
        const { x, y, width, height } = this.#board.terrain
        return { x: room.left + x, y: room.top + y, width, height }
    }

    /** How many pixels of the interface a meter of the arena takes. */
    public get meter(): number { return this.#board.meter }

    /** The living units shown on the arena, as they are shown, in the interface. */
    public get shownUnits(): AmbientUnit[] {
        const room = this.#arenaRoom
        if(!room || !this.arenaSettled) return []
        const seen = this.scene.living.filter(({ unit }) => {
            return this.#board.sight.seen(unit) && this.#onScreen(unit)
        })
        return seen.map(({ unit, direction, hearts }) => {
            const { x, y } = this.#board.positionOf(unit)
            const [headX, headY] = this.#board.heartsAnchor(unit)
            return {
                unit, hearts,
                position: { x: room.left + x, y: room.top + y },
                head: { x: room.left + headX, y: room.top + headY + 1 },
                facing: { x: direction.x, y: direction.y },
            }
        })
    }

    /** Are the panels around the arena shown? What comes after a battle goes in their place. */
    public get panels(): boolean { return this.#layers[2].content.visible }

    public set panels(visible: boolean){
        this.#layers[2].content.visible = visible
    }

    /** May the players not plan a unit, its round being another's, or theirs being given? */
    public isLocked(unit: Unit): boolean {
        return this.#ready || this.#launched || this.#locks.isLocked(unit)
    }

    /** Does a unit show on the arena: seen by the team of the players? */
    public isSeen(unit: Unit): boolean {
        return this.#board.sight.seen(unit)
    }

    /** Stop showing the battle. */
    public dispose(): void {
        this.#unregisterObservers()
        this.#stopAnimations()
        this.#board.dispose()
    }

    /**
     * Play on what the battle told, then lay the arena under the panels. The input was given to the interface
     * already, so the clicks a widget took are consumed.
     */
    public frame(input: InputFrame, world: Painter, dt: number): void {
        // The panels are sized from the interface: a new size of the window lays them out again.
        const size = `${this.ui.width}×${this.ui.height}`
        if(size !== this.#size){
            this.#size = size
            this.refresh()
        }
        // The board is read as it was laid out at the frame before, which is what the players act on.
        if(this.#arenaRoom) this.#cameraInput.read(input, this.#arenaRoom, this.ui.scale, dt)
        this.#tooltip.frame(input)
        this.#clock.advance(dt)
        if(this.mode === "playing") this.#board.acting = this.scene.actor
        const sightChanged = this.#board.sight.update(this.scene, this.#watching, dt)
        if(sightChanged || this.scene.version !== this.#shownVersion) this.refresh()
        this.ui.update(dt)
        this.#hud.frame(dt)
        const room = this.#placeArena()
        const { left, top } = room
        const clear = this.#placeControls()
        this.#phases.step = this.scene.step
        this.#moveCamera(dt, clear)
        this.#board.ground = this.options.ground?.() ?? this.#defaultGround
        this.#board.fit(this.#engine, this.#arenaView.roomIn(room.right - left, room.bottom - top), clear)
        this.#fitted = this.#engine
        // Drawn in a texture of its own, before the interface draws the arena it lies on.
        this.#board.fog.prepare(world, this.#board.sight, this.#engine.arena, this.#board.settledMeter)
        this.#board.prepare(world)
        this.#arenaHearts.place(unit => {
            const [x, y] = this.#board.heartsAnchor(unit)
            return [left + x, top + y] as const
        }, unit => {
            const [x, y] = this.#board.feetAnchor(unit)
            return [left + x, top + y] as const
        }, unit => this.#onScreen(unit))
        const { picture, under } = this.#hud.leftZones
        this.#statusList.place(picture, under)
        // The arena takes no pointer: it is over it when over no widget.
        const { pointerX, pointerY } = this.ui
        const arenaUnit = this.ui.hovered ? null : this.#board.unitAt(pointerX - left, pointerY - top)
        if(arenaUnit !== this.#arenaUnit){
            if(this.#arenaUnit) this.options.sounds?.hover(false)
            if(arenaUnit) this.options.sounds?.hover(true)
        }
        this.#arenaUnit = arenaUnit
        this.#showHighlighted()
        // The board moves at every frame: the arena draws it again, from itself, being opaque.
        this.#arenaView.invalidate()
    }

    /** Build the panels again, from the battle as it stands. */
    public refresh(): void {
        // The widgets under the pointer are built again: what they hovered is no longer told.
        this.#hovered = null
        this.#panelUnit = null
        this.#panelHovers.clear()
        this.#board.indicators = []
        this.#hovers?.remove()
        this.#tooltip.reset()
        const rows = this.#arenaHearts.rebuild(this.scene, unit => this.#board.sight.seen(unit))
        this.#hovers = Detail.all(this.#hud.refresh(), rows)
        this.#tooltip.attach(this.#hovers)
        this.#listed = undefined
        this.#shownVersion = this.scene.version
        this.#showHighlighted()
    }

    /** Start the chain of a unit over, when cards it may hold left the hand: it is planned again. */
    public handChanged(unit: Unit): void {
        if(this.mode !== "planning" || !this.drafts.has(unit)) return
        this.drafts.set(unit, this.#newDraft(unit))
    }

    /** A draft of a unit with its plan emptied: its cards are all in the hand again. */
    #newDraft(unit: Unit): Draft {
        if(unit.plan.cards.length > 0) unit.setPlan(new CardChain())
        return new Draft(unit)
    }

    /** Show the rest of what is being shown back at once. */
    public catchUp(): void {
        if(this.mode !== "playing") return
        this.#stopAnimations()
        this.animations.add(instant(() => this.#fill()))
    }

    /** Show what a root of a chain would do while the pointer is over it, until it leaves. */
    public hoverRoot(unit: Unit, index: number, over: boolean, card?: Card): void {
        this.#hover({ unit, index, shown: card }, over)
    }

    /** Highlight a unit while the pointer is over what stands for it in the panels, until it leaves. */
    public hoverUnit(unit: Unit, over: boolean): void {
        // Counted: going from the block of a unit to a chip in it, the chip may come over before the block
        // is left, and the unit stays highlighted all along.
        const count = (this.#panelHovers.get(unit) ?? 0) + (over ? 1 : -1)
        if(count > 0) this.#panelHovers.set(unit, count)
        else this.#panelHovers.delete(unit)
        this.#panelUnit = over ? unit : [...this.#panelHovers.keys()].at(-1) ?? null
        this.#showHighlighted()
    }

    /** Show what a card of the hand would do at the end of the chain while the pointer is over it. */
    public hoverCard(card: Card, over: boolean): void {
        this.#hover({ card }, over)
    }

    /**
     * Show what a status, a process, a usable or an item of a unit would do while the pointer is over it,
     * nothing more than the text when it has no preview.
     */
    public hoverThing(unit: Unit, thing: Partial<Previewable>, over: boolean): void {
        this.#hover({ unit, thing }, over)
    }


    readonly #clock = new FrameClock()
    readonly #battleAnimations: BattleAnimations
    readonly #board: BoardView
    readonly #hud: Hud
    readonly #arenaHearts: ArenaHearts

    /** The bubbles that tell what is hovered. */
    readonly #tooltip: DetailTooltip

    /** What the panels and the arena tell while hovered, until they are built again. */
    #hovers: Detail|null = null

    /** What the list of the statuses and processes tells while hovered, until it is built again. */
    #statusHovers: Detail|null = null
    readonly #statusList: StatusList

    /** The unit whose statuses the list shows, undefined before it is built. */
    #listed: Unit|null|undefined

    /** The layers it lays its panels in: the hearts over the arena, then the interface. */
    readonly #layers: readonly [Layer, Layer, Layer, Layer]
    readonly #playControl: PlayControl
    readonly #controlsView: PlayControlView

    /** The playing controls and the button of the tactical view, under the steps of the round. */
    readonly #controlsRow = new Box("row", { gap: 2 })

    /** The button of the tactical view, at the end of that row. */
    #tactical: Panel

    /** The steps of the round, the one shown lit. */
    readonly #phases: PhaseStrip

    /** What reads the mouse and the keyboard on the arena. */
    readonly #cameraInput: BoardCameraInput

    /** The battle the camera was last pointed at when it was newly shown, none before the first. */
    #looked: Battle|null = null

    /** The unit selected the camera was last told of, none for none. */
    #followed: Unit|null = null

    /** The ground of the arenas when the host tells none. */
    readonly #defaultGround = groundOf()

    /** The arena as a component, in the layer under the hearts. */
    readonly #arenaView: ArenaView

    /** Where the arena lies in the interface, as last placed. */
    #arenaRoom: UiRect|null = null

    /** The battle the arena was last fitted to, none before it was. */
    #fitted: Battle|null = null

    #engine: Battle

    #locks: BattleLocks

    /** What it listens to on the battle shown. */
    #observers = new Scope()

    /** The observers of the plans of the units: they change with the units of the battle. */
    #planObservers = new Scope()

    /** Did the players say they are ready, for another to launch the round? */
    #ready = false

    /** Did the round start, its replay not shown yet? */
    #launched = false

    /** Does a battle loaded wait for what is being shown to end? */
    #loadWaiting = false

    /** What the scene was at when the panels were last built, to build them again only when it changes. */
    #shownVersion = -1

    /** How many events of the battle were already read. */
    #read = 0

    /** The size of the interface the panels were laid out for, none before the first frame. */
    #size = ""

    /** What the pointer is over that has a preview, none when nothing. */
    #hovered: Hovered|null = null

    /** The unit the pointer is over in the panels, none when none. */
    #panelUnit: Unit|null = null

    /** How many things standing for each unit the pointer is over, in the panels. */
    readonly #panelHovers = new Map<Unit, number>()

    /** The unit the pointer is over in the arena, none when none. */
    #arenaUnit: Unit|null = null


    //// The battle, shown ////

    /**
     * Read the whole of the battle, and open what its phase asks for.
     *
     * @param take - What takes the state to show, the battle as it is now by default.
     * @param phase - The phase of that state.
     */
    #fill(take = this.scene.capture(this.#engine), phase: Phase = this.#engine.phase): void {
        take()
        if(phase === "over") this.#finish()
        else if(phase === "draw" && this.#drives) this.#nextRound()
        else {
            this.scene.step = phase === "draw" ? "draw" : "choice"
            this.#startPlanning()
        }
    }

    /** Show a step of the round once what was told before it has played. */
    #stepTo(step: PhaseStep): void {
        this.animations.add(instant(() => {
            this.scene.step = step
        }))
    }

    /** Add what the battle tells to what the screen plays, as it comes. */
    #registerObservers(): void {
        const battle = this.#engine
        this.#observers.remove()
        // The replay holds on a card played, refused or disabled, while paused.
        const holds: Holds = new Map<AnyObservable, UiAnimation>([
            [battle.signals.cardActivated, this.#playControl.gate()],
            [battle.signals.cardInvalid, this.#playControl.gate()],
            [battle.observers.of(STEP_DISABLED), this.#playControl.gate()],
        ])
        this.#observers = new Scope(...forwardAround(
            this.animations, this.options.forwarded ?? null, battleForwardables(battle),
            () => [
                ...this.#battleAnimations.register(battle),
                battle.phaseChanged.add(phase => {
                    if(phase === "execution"){
                        this.animations.add(instant(() => this.#startPlaying()))
                        return
                    }
                    const take = this.scene.capture(battle)
                    this.animations.add(instant(() => {
                        this.#readEvents()
                        this.#fill(take, phase)
                    }))
                }),
                battle.loaded.add(() => {
                    this.#watchPlans()
                    this.#showLoaded()
                }),
                // Not chained: the planning panel closes at once, whatever holds the replay of what comes.
                battle.preparationEnding.add(() => {
                    this.#launched = true
                    this.drafts.clear()
                    this.refresh()
                    this.#stepTo("preparation")
                }),
                // THE STEPS OF THE ROUND //
                battle.signals.phase.add(phase => {
                    if(phase === "draw") this.#stepTo("draw")
                }),
                battle.prepEnded.add(() => this.#stepTo("usables")),
                battle.passStarted.add(() => this.#stepTo("combat")),
            ],
            holds,
        ))
        this.#watchPlans()
    }

    /** Show the panels again when the plan of a unit changes while the players put their chains together. */
    #watchPlans(): void {
        this.#planObservers.remove()
        const battle = this.#engine
        this.#planObservers = new Scope(...battle.units.map(unit => unit.onPlanChange.add(() => {
            if(this.mode === "planning" && battle.phase === "preparation") this.refresh()
        })))
    }

    #unregisterObservers(): void {
        this.#observers.remove()
        this.#planObservers.remove()
        this.#observers = new Scope()
        this.#planObservers = new Scope()
    }

    /** Drop what waits to be played, and end what is going on. */
    #stopAnimations(): void {
        this.animations.cancel()
        this.#playControl.cancel()
        this.#clock.finish()
    }

    /**
     * Show a battle loaded once what is being shown ended, as it stands now. When another load already waits,
     * the viewer is a whole preparation late: what is left is dropped.
     */
    #showLoaded(): void {
        const battle = this.#engine
        if(this.#loadWaiting) this.#stopAnimations()
        this.#loadWaiting = true
        const take = this.scene.capture(battle)
        const { phase } = battle
        this.animations.add(instant(() => {
            this.#loadWaiting = false
            this.#read = 0
            this.#fill(take, phase)
        }))
    }

    /** Tie the panels to what the players do. */
    #connectInputs(): void {
        this.#hud.actions = {
            choose: unit => {
                this.#choose(unit)
                // Even the unit already followed: picking it in the panels asks to see it.
                this.#board.camera.resume()
            },
            pick: card => this.#pick(card),
            remove: place => this.#remove(place),
            variant: (place, variant) => this.#variant(place, variant),
            variantTo: variant => this.#variantTo(variant),
            toggleUsable: index => this.#toggleUsable(index),
            launch: () => this.launch(),
            skip: () => this.#skip(),
            rebuild: () => this.refresh(),
        }
    }


    //// Planning ////

    #choose(unit: Unit): void {
        this.active = unit
        this.#chosen = unit
        this.#board.chosen = unit
        this.#hud.follow(unit)
        this.warning = null
        this.refresh()
    }

    #pick(card: Card): void {
        const placement = this.#draft()?.place(card)
        const before = this.warning
        this.warning = placement === "full" ? ["La chaîne est pleine : reprends une ", CARTE, " avant d'en poser une autre."]
            : null
        // A card placed is told by the plan of the unit; a warning alone is not.
        if(placement !== "placed" || before !== null) this.refresh()
    }

    #remove(place: number): void {
        this.#draft()?.remove(place)
    }

    #variant(place: number, variant: Card): void {
        this.#draft()?.variant(place, variant)
    }

    #variantTo(variant: Card): void {
        this.#draft()?.choose(variant)
        this.refresh()
    }

    #toggleUsable(index: number): void {
        this.#draft()?.toggle(index)
        this.refresh()
    }

    /**
     * Commit every chain of the players, unless one cannot be played. Then the round starts, or, when it is
     * another's to launch, the players wait for it.
     */
    public launch(): void {
        if(this.mode !== "planning" || !this.launchable) return
        const battle = this.#engine
        for(const [unit, draft] of this.drafts){
            const problems = draft.chain.problems(unit.stats.chainSize.value)
            if(problems.length === 0) continue
            this.#refuse(unit, [unit, " : ", problems.join(" ")])
            return
        }
        const ready = this.saysReady
        const missing = battle.awaited.units.find(unit => !this.drafts.has(unit))
        if(missing && !ready){
            this.#refuse(missing, [missing, " attend encore sa chaîne."])
            return
        }
        for(const [unit, draft] of this.drafts){
            battle.commit(unit, draft.chain)
            // The cards of a chain leave the hand as it is shown too: no event of the round tells it.
            this.scene.change(unit, shown => { shown.hand = [...unit.hand] }, false)
            battle.activate(unit, draft.usables)
        }
        if(ready){
            this.#ready = true
            this.drafts.clear()
            this.refresh()
            this.options.ready?.()
            return
        }
        battle.advance()
    }

    /** Start the round another was waiting for, every chain committed, whoever committed them. */
    public startRound(): void {
        const battle = this.#engine
        // The chains committed elsewhere left the hands shown too: no event of the round tells it.
        for(const unit of battle.initiative){
            this.scene.change(unit, shown => { shown.hand = [...unit.hand] }, false)
        }
        battle.advance()
    }

    /** Say why the round cannot start, on the unit that holds it back. */
    #refuse(unit: Unit, why: Text): void {
        this.warning = why
        this.active = unit
        this.refresh()
    }

    /**
     * The button turning the tactical view of the arena on and off: an open eye in the normal view, a closed
     * one in the tactical view, which lights the button up.
     */
    #tacticalButton(): Panel {
        const { theme } = this.options
        const lit = { ...theme.button, normal: NineSlice.flat(theme.white, TACTICAL_ON) }
        const tactical = this.#board.tactical
        const eye = new Image(this.sprites.eye(!tactical))
        const button = new Button(theme, eye, tactical ? { looks: lit } : {})
        button.onActivate = () => {
            this.#board.tactical = !this.#board.tactical
            this.#showTactical()
        }
        // Framed as the playing controls are.
        const frame = new Panel(theme, { background: NineSlice.flat(theme.white, CONTROLS_FRAME), padding: 1 })
        frame.content = button
        return frame
    }

    /** Put a button of the tactical view built from what is shown in the place of the one there. */
    #showTactical(): void {
        const next = this.#tacticalButton()
        this.#controlsRow.remove(this.#tactical)
        this.#tactical = next
        this.#controlsRow.add(next)
    }

    #skip(): void {
        if(this.skippable) this.catchUp()
    }

    /** Where the units and the deck are in the interface, for the particles. */
    public readonly anchors: BattleAnchors = {
        unitPosition: unit => this.#unitAt(unit, (x, y) => ({ x, y })),
        heartsOf: unit => this.#unitAt(unit, (x, y) => ({ x, y })),
        feetOf: unit => this.#unitAt(unit, (x, y) => ({ x, y }), true),
        deckPile: () => this.#hud.pileCenter(),
    }

    /** A point of a unit on the arena, in the interface, none while it is unseen or the arena not placed. */
    #unitAt<T>(unit: Unit, make: (x: number, y: number) => T, feet = false): T|null {
        const room = this.#arenaRoom
        if(!room || !this.visible || !this.#board.sight.seen(unit) || !this.#onScreen(unit)) return null
        const [x, y] = feet ? this.#board.feetAnchor(unit) : this.#board.heartsAnchor(unit)
        return make(room.left + x, room.top + y)
    }

    /** Tell where the arena lies, over the whole interface. */
    #placeArena(): UiRect {
        const room = this.#hud.arenaRoom()
        this.#arenaRoom = room
        return room
    }

    /**
     * Give the steps of the round the width the columns of panels leave.
     *
     * @returns What nothing lies over of the arena: what the panels leave, under the controls.
     */
    #placeControls(): UiRect {
        const clear = this.#hud.clearRoom()
        const width = clear.right - clear.left
        const strip = { width, height: PHASE_STRIP_HEIGHT }
        if(this.#phases.fixedSize?.width !== width) this.#phases.fixedSize = strip
        const under = this.#controlsTop + this.#controlsRow.measure(Infinity).preferredHeight + GAP
        return { ...clear, top: Math.max(clear.top, under) }
    }

    /** Where the playing controls lie, under the button of the round, in virtual pixels from the top. */
    get #controlsTop(): number {
        return this.#hud.roundBottom + GAP
    }

    /**
     * Point the camera of the board before the arena is fitted: on a unit of the players when another
     * battle is shown, then after the unit selected once it is past an edge of what is clear of the arena,
     * as long as the players see it and no hand drags the view.
     */
    #moveCamera(dt: number, clear: UiRect): void {
        const { camera, sight } = this.#board
        const battle = this.#engine
        camera.advance(dt)
        // A BATTLE NEWLY SHOWN: ITS UNITS ARE IN THE SCENE ONCE IT IS FILLED //
        if(this.#looked !== battle){
            const shown = this.scene.living.filter(({ unit }) => battle.units.includes(unit))
            if(shown.length > 0){
                this.#looked = battle
                camera.reset()
                const team = this.viewpoint
                const own = shown.find(({ unit }) => unit.team === team && unit.controller === "player")
                // A SMALL ARENA IS SHOWN CENTERED //
                if(own && isLargeArena(battle.arena)) camera.centerOn(own.position)
            }
        }
        // THE UNIT SELECTED: ANOTHER ONE, EVEN AT THE TURN OF A ROUND, IS FOLLOWED WHATEVER A HAND DID //
        const selected = this.active
        if(selected !== this.#followed){
            this.#followed = selected
            camera.resume()
        }
        if(!selected || this.#cameraInput.dragging || !sight.seen(selected)) return
        const shown = this.scene.of(selected)
        if(shown) camera.follow(shown.position, dt, this.#board.groundWithin(clear))
    }

    /** Is a unit in the part of the arena shown? */
    #onScreen(unit: Unit): boolean {
        return this.#board.shows(this.#board.positionOf(unit))
    }

    /** Highlight the unit of a status while the pointer is over its icon, and say what the status is. */
    #hoverStatus(unit: Unit, status: ShownStatus, over: boolean): void {
        this.hoverUnit(unit, over)
        this.hoverThing(unit, unit.statusOf(status.type) ?? NO_PREVIEW, over)
    }

    /** Highlight the unit of a process while the pointer is over its icon, and say what the process is. */
    #hoverProcess(unit: Unit, process: Process, over: boolean): void {
        this.hoverUnit(unit, over)
        this.hoverThing(unit, process, over)
    }

    /** Light up the highlighted unit everywhere it shows. */
    #showHighlighted(): void {
        const listed = this.highlighted ?? this.active
        if(listed !== this.#listed){
            this.#listed = listed
            this.#statusHovers?.remove()
            this.#statusHovers = this.#statusList.rebuild(listed, this.scene)
            this.#tooltip.attach(this.#statusHovers)
        }
        this.#board.highlighted = this.highlighted
        this.#hud.highlight(this.highlighted)
    }

    #draft(): Draft|undefined {
        return this.active ? this.drafts.get(this.active) : undefined
    }

    /** Hear that the pointer came over something with a preview, or left it, then show it. */
    #hover(hovered: Hovered, over: boolean): void {
        if(over) this.#hovered = hovered
        else if(this.#hovered && sameHovered(this.#hovered, hovered)) this.#hovered = null
        else return
        this.#showHovered()
    }

    /**
     * The team whose sight the arena is shown through, none to show all of it: a battle nobody plays, or one
     * over, shown to its end.
     */
    get #watching(): Team|null {
        const battle = this.#engine
        if(battle.phase === "over" && this.mode !== "playing") return null
        return battle.units.some(unit => unit.controller === "player") ? this.viewpoint : null
    }

    /**
     * Say what the thing hovered does, at any time, and show what it would do during the preparation, as the
     * team watching sees the battle: what it does not see is in the way of nothing.
     */
    #showHovered(): void {
        const watching = this.#watching
        const previews = (): readonly Indicator[] => this.#previewHovered()
        this.#board.indicators = watching ? this.#engine.lookingThrough(watching, previews) : previews()
    }

    /** What the thing hovered would do, drawn over the arena: nothing for a unit that does not show. */
    #previewHovered(): readonly Indicator[] {
        const hovered = this.#hovered
        const battle = this.#engine
        const planning = this.mode === "planning"
        if(!hovered) return []
        if("thing" in hovered){
            const { unit, thing } = hovered
            if(!planning || !this.isSeen(unit)) return []
            return thing.preview?.({ battle, unit, pose: unit })?.indicators ?? []
        }
        if("card" in hovered){
            const { card } = hovered
            return indicatorsOf(planning ? this.#draft()?.previewWith(battle, card) ?? null : null)
        }
        const { unit, index } = hovered
        if(!planning || !this.isSeen(unit)) return []
        const draft = this.drafts.get(unit)
        return indicatorsOf(draft
            ? draft.previewRoot(battle, index)
            : battle.planOf(unit)?.preview(battle, unit)[index] ?? null)
    }

    /** Open the preparation on the screen: a draft for each unit the players may plan. */
    #startPlanning(): void {
        this.mode = "planning"
        this.warning = null
        this.#ready = false
        this.#launched = false
        this.drafts.clear()
        this.#openDrafts()
        this.active = [...this.drafts.keys()][0] ?? this.#sameUnit(this.active)
        this.#chosen = this.active
        this.#board.chosen = this.active
        this.#board.acting = null
        this.#readEvents()
        this.refresh()
    }

    /** Open a draft for each unit of the players not locked, and close those of the units locked. */
    #openDrafts(): void {
        const battle = this.#engine
        for(const unit of battle.initiative){
            if(this.isLocked(unit)) this.drafts.delete(unit)
            else if(unit.controller === "player" && !this.drafts.has(unit)) this.drafts.set(unit, this.#newDraft(unit))
        }
    }

    /**
     * The unit of the battle shown that stands for one selected before, by its name: a battle loaded has its
     * units new, and the one looked at stays. None when none.
     */
    #sameUnit(unit: Unit|null): Unit|null {
        return unit ? this.#engine.units.find(other => other.name === unit.name) ?? null : null
    }


    //// Playing and after ////

    /** Show the round launched, which the battle played out at once. */
    #startPlaying(): void {
        this.mode = "playing"
        this.#board.chosen = null
        this.#readEvents()
        this.refresh()
    }

    /** Start the next round, its draw shown back before the preparation opens. */
    #nextRound(): void {
        this.mode = "playing"
        this.#board.chosen = null
        this.#engine.advance()
        // Its draw is shown from now on, by the units it holds: the first round has none shown before it.
        this.scene.reorder(this.#engine.initiative)
        this.refresh()
    }

    #finish(): void {
        this.scene.step = null
        this.#board.acting = null
        this.mode = "planning"
        this.drafts.clear()
        // The unit selected before the round is the one followed again.
        const chosen = this.#chosen && this.#engine.units.includes(this.#chosen) ? this.#chosen : this.#sameUnit(this.#chosen)
        this.#chosen = chosen
        this.#board.chosen = chosen
        if(chosen) this.active = chosen
        this.#readEvents()
        this.refresh()
        this.options.over(this.#engine)
    }

    /** Pass the new events of the battle to the log. */
    #readEvents(): void {
        const { events } = this.#engine
        const fresh = events.slice(this.#read)
        this.#read = events.length
        for(const event of fresh){
            const text = eventText(event)
            if(text) this.log.push(text)
        }
        this.log.splice(0, Math.max(0, this.log.length - LOG_SIZE))
    }
}

/** Do two hovered things stand for the same? */
function sameHovered(first: Hovered, second: Hovered): boolean {
    if("card" in first || "card" in second) return "card" in first && "card" in second && first.card === second.card
    if("thing" in first || "thing" in second){
        return "thing" in first && "thing" in second && first.unit === second.unit && first.thing === second.thing
    }
    return first.unit === second.unit && first.index === second.index && first.shown === second.shown
}

/** What a root preview draws: its indicators, and a "?" where the viewer cannot be sure. */
function indicatorsOf(root: RootPreview|null): readonly Indicator[] {
    if(!root) return []
    const doubts: Indicator[] = []
    if(!root.preview || root.uncertain) doubts.push({ kind: "label", at: root.start.position, text: "?", color: NOTE_COLOR })
    return [...doubts, ...root.preview?.indicators ?? []]
}
