import { Color } from "../../../../engine/math"
import { Box, Button, Label, OverflowContainer, NineSlice, Panel, Paragraph, Rect, Simplifiable } from "../../../../engine/ui"
import { Scroll, Tabs } from "../../../../engine/ui"
import type { Component, Image, Layer, LinkListener, SimplifiableOptions, Theme } from "../../../../engine/ui"
import { concat } from "../../../../semantic"
import type { Text } from "../../../../semantic"
import { CARTE } from "../../sim/base/keywords"
import { deckName } from "../../sim/run/deckName"
import type { Battle } from "../../sim/battle/Battle"
import type { Team } from "../../sim/battle/Team"
import type { Unit } from "../../sim/battle/Unit"
import type { Card } from "../../sim/card/Card"

import { statLines } from "../describe"
import { unlimitedShown } from "./Draft"
import type { Draft } from "./Draft"
import { actionsRoom, battleGrid, chainWidth, GAP, ROUND_TOP, sideWidth } from "../hud/BattleGrid"
import { CONTROLS_FRAME } from "../hud/PlayControlView"
import type { BattleGrid, UiRect } from "../hud/BattleGrid"
import { CardFlight, flightSize } from "../hud/CardFlight"
import { CARD_LOOKS, CardView } from "../hud/CardView"
import { ChainStrip, FlatStrip, LINK_ROOM, stripOfView } from "../hud/ChainStrip"
import type { StripCard, StripPlace } from "../hud/ChainStrip"
import { TinyCard } from "../hud/TinyCard"
import { UnitFigure } from "../hud/UnitFigure"
import { onlySolid } from "../hud/ArenaHearts"
import { CardChain } from "../../sim/card/CardChain"

import { DeckPile } from "../hud/DeckPile"
import { Detail } from "../hud/Detail"
import { viewDetails } from "../hud/viewDetails"
import { SlotView } from "../hud/SlotView"
import { previewDraw } from "./drawPreview"
import type { DrawPreview } from "./drawPreview"
import { StatusProcessList } from "../hud/StatusProcessList"
import { heartsRow } from "../hud/HeartView"
import type { Heart } from "../../sim/heart/Heart"
import { HoverPanel } from "../hud/HoverPanel"
import { TurnArrow } from "../hud/TurnArrow"
import { colorOf } from "../look/colors"
import {
    CHOSEN_TEXT, DIM_INK_TEXT, DIM_TEXT, INK_TEXT, STAT_DOWN, STAT_UP, STAT_UP_INK, WARNING_INK_TEXT,
    WARNING_TEXT,
} from "../look/theme"
import { PAPER_MARGIN, PAPER_TINT, paperFrame } from "../look/paper"
import { FRAME_THICKNESS } from "../look/wood"
import type { Wood } from "../look/wood"
import { decksOf } from "./BattleScene"
import type { BattleScene, Flight, SceneDeck } from "./BattleScene"
import { BagView } from "../hud/BagView"
import { countText, countTold, stacked, stackUsesText } from "../hud/stacks"
import { AbsItemIcon, THING_ICON_SIZE } from "../hud/AbsItemIcon"
import type { Carried, Usable } from "../../sim/usable/Usable"
import type { Item } from "../../sim/item/Item"
import type { Previewable } from "../../sim/battle/preview/Previewable"
import { described, usableText } from "../../sim/halt/subs/shown"
import { withPicture } from "../hud/UnitPicture"
import type { UnitSprites } from "../look/UnitSprites"

/** What a status the unit no longer holds shows: nothing, always the same so leaving it is recognized. */
export const NO_PREVIEW: Partial<Previewable> = {}

/** How many hearts fit beside the name of a unit in the initiative: more go on a line of their own. */
const HEARTS_BESIDE_NAME = 12

/** Where the game stands, for the interface. */
export type Mode = "planning"|"playing"

/** The size the scroll of the units asks for: it takes whatever room its panel gives it. */
const SCROLL_SIZE = 40

/** The space between two cards of the hand when there is room, in virtual pixels. */
const HAND_GAP = 2

/** How many lines of the log the journal keeps. */
const LOG_LINES = 40

/** What it says while the round is not the players' to start. */
const WAITING = "En attente..."

/** How long the button of the round stays disabled after it changed, in seconds, so a click meant for the last one misses. */
const ROUND_BUTTON_LOCK = 1

/** What the button of the round says to skip, by where it goes. */
const SKIP_TEXT = {
    draw: "Passer jusqu'à la pioche",
    preparation: "Passer la pioche",
    end: "Passer jusqu'à la fin",
} as const

/** The color behind a unit highlighted in the panels. */
const HIGHLIGHT = new Color(0.75, 0.4, 0.2, 0.55)

/** The outline of the sprite of the unit selected or highlighted. */
const PICTURE_EDGE = new Color(1, 1, 1)

/** What the picture of a unit the players do not see is multiplied by. */
const UNSEEN_TINT = new Color(0.4, 0.4, 0.45, 0.7)

/** How fast the list of the units goes to the unit followed, in virtual pixels per second. */
const FOLLOW_SPEED = 240

/** The share of the distance left that the list covers each second when following, so far units are reached fast. */
const FOLLOW_EASE = 8

/** The color behind the unit selected, in the panels. */
const SELECTED = new Color(0.45, 0.38, 0.15, 0.55)

/** The game, as the interface reads it and acts on it. */
export interface HudHost {
    readonly battle: Battle

    /** The battle as it is shown: where the panels read the hearts, the statuses, who stands. */
    readonly scene: BattleScene

    /** The pictures of the units, on the left of what tells about each. */
    readonly sprites: UnitSprites
    readonly mode: Mode

    /** The team whose chains it sees whole, and whose units the players plan. */
    readonly viewpoint: Team

    /** How deep the run went. */
    readonly depth: number

    /** The wood of the panels, none before it is loaded. */
    readonly wood: Wood|null

    /** May the players still launch the round, or say they are ready? */
    readonly launchable: boolean

    /** May the round being shown be skipped? */
    readonly skippable: boolean

    /** Where skipping goes: the draw of the next round, the preparation after it, or the end of the battle. */
    readonly skipTarget: keyof typeof SKIP_TEXT

    /** Does the button of the round only say the players are ready? */
    readonly saysReady: boolean

    readonly drafts: ReadonlyMap<Unit, Draft>

    /** The unit whose chain is being put together, none when none is. */
    readonly active: Unit|null

    /** What happened lately, the latest last. */
    readonly log: readonly Text[]

    /** Why the round cannot start, or why the last click did nothing, none when all is well. */
    readonly warning: Text|null

    /** The unit the pointer is over, in the arena or in the panels, none when none. */
    readonly highlighted: Unit|null

    /** Hear that the pointer came over a root of the chain of a unit, or left it. */
    hoverRoot(unit: Unit, index: number, over: boolean, card?: Card): void

    /** Hear that the pointer came over a card of the hand, or left it. */
    hoverCard(card: Card, over: boolean): void

    /** May the players not plan a unit? */
    isLocked(unit: Unit): boolean

    /** Does a unit show on the arena? One the players do not see is listed all the same, told apart. */
    isSeen(unit: Unit): boolean

    /** Hear that the pointer came over what stands for a unit in the panels, or left it. */
    hoverUnit(unit: Unit, over: boolean): void

    /** Hear that the pointer came over a status, a process, a usable or an item of a unit, or left it. */
    hoverThing(unit: Unit, thing: Partial<Previewable>, over: boolean): void
}

/** The panels a click on their button simplifies. */
type Simplified = "info"|"units"

/** What the players do on the panels. */
export interface HudActions {
    /** Build the panels again: one was simplified or brought back, or another of its pages is shown. */
    rebuild(): void

    /** Select a unit: a unit of the players to put its chain together, any other to look at its chain. */
    choose(unit: Unit): void

    /** Place a card of the hand where it fits best. */
    pick(card: Card): void

    /** Take a placed card back to the hand. */
    remove(place: number): void

    /** Change the card placed at a place of the chain for another variant of it. */
    variant(place: number, variant: Card): void

    /** Choose the variant of a card of the hand that is shown, placing nothing. */
    variantTo(variant: Card): void

    /** Choose to use what lies at a place of the belt of the unit planned, or not to use it anymore. */
    toggleUsable(index: number): void

    launch(): void
    skip(): void
}

/** What the panels do before a screen tied them. */
const NO_ACTIONS: HudActions = {
    choose: () => {}, pick: () => {}, remove: () => {}, variant: () => {}, variantTo: () => {}, toggleUsable: () => {},
    launch: () => {}, skip: () => {}, rebuild: () => {},
}

/** How wide the count of the hand and the decks may be together, in virtual pixels. */
const DECKS_ROOM = 110

/** The pages of the panel of the unit selected, by their place among its tabs. */
const INFO_PAGES = ["Stats", "Journal"] as const

/**
 * The panels over the arena, laid out by a {@link battleGrid}, each with its place at every phase: the unit
 * selected, drawn as on the arena, at the top left, its stats and the journal under it, what the players act
 * with, its usables, its hand and its decks, at the bottom left, the units at the top right and the chain of
 * the unit selected under them. The button of the round lies at the top middle, under its steps. A small
 * button simplifies the stats, which it folds away, and the units, whose cards it makes tiny.
 * Everything is done by clicking cards: no button but the one of the round, those two and the tabs.
 *
 * @remarks
 * It is built again whole each time the game changes: a few dozen widgets, and only when the player acts
 * or a step plays, never every frame. What the pointer hovers is told in bubbles, which never rebuild the
 * widgets under the pointer.
 */
export class Hud {


    /** What the players do goes there, nothing before the screen ties it. */
    public actions: HudActions = NO_ACTIONS


    constructor(
        public readonly theme: Theme,
        public readonly layer: Layer,
        public readonly host: HudHost,

        /** The size of the interface, in virtual pixels, read at each build. */
        public readonly size: () => { readonly width: number, readonly height: number },

        /** What hears the words of the texts of the panels the pointer comes over. */
        public readonly hearLink: LinkListener,
    ){
        this.#units = new Scroll(theme, { width: SCROLL_SIZE, height: SCROLL_SIZE })
        this.#details = new Scroll(theme, { width: SCROLL_SIZE, height: SCROLL_SIZE })
        this.#journal = new Scroll(theme, { width: SCROLL_SIZE, height: SCROLL_SIZE })
        const height = CARD_LOOKS.chain.height + LINK_ROOM + theme.scrollbar.width
        this.#chainScroll = new Scroll(theme, { axis: "horizontal", width: SCROLL_SIZE, height })
    }


    /**
     * Build the interface again from the game.
     *
     * @returns What the cards, hearts, icons and piles built tell while the pointer is over them.
     */
    public refresh(): Detail {
        const content = this.layer.content
        for(const child of [...content.children]) content.remove(child)
        this.#standsFor.clear()
        this.#pictures.clear()
        this.#lit = null
        this.#highlight = NineSlice.flat(this.theme.white, HIGHLIGHT)
        this.#selected = NineSlice.flat(this.theme.white, SELECTED)
        this.#piles.clear()
        this.#landing = null
        this.#litViews = []
        this.#figure = null
        this.#roundButton = null
        this.#chainScroll.parent?.remove(this.#chainScroll)
        this.#chainScroll.content = null
        // PANELS //
        const { active, scene } = this.host
        const unit = scene.drawer ?? active
        // One teller for the chain and the hand: the copies of a card share the decks they came from between them.
        this.#teller = this.#draft()?.unit.decks.homeTeller() ?? null
        const portrait = active ? this.#panel(this.#portrait(active)) : null
        const info = this.#infoPanel()
        const units = this.#unitsPanel()
        const chain = unit ? this.#panel(this.#chainBlock(unit)) : null
        const actions = unit ? this.#actionsBlock(unit) : null
        // PLACES //
        const { width, height } = this.size()
        const side = sideWidth(width)
        const wanted = actions ? actions.measure(Infinity).preferredWidth : side
        const actionsWidth = Math.min(actionsRoom(width), Math.max(side, wanted))
        const sized = (panel: Component): { width: number, height: number } => {
            const hint = panel.measure(side)
            return { width: hint.preferredWidth, height: hint.preferredHeight }
        }
        const grid = battleGrid(width, height, {
            actions: { width: actionsWidth, height: actions?.measure(actionsWidth).preferredHeight ?? 0 },
            chain: chain?.measure(chainWidth(width)).preferredHeight ?? 0,
            portrait: portrait ? sized(portrait) : null,
            info: this.#simplified.info ? sized(info) : null,
            units: this.#simplified.units ? this.#listedHeight(units, side) : null,
        })
        this.#zones = grid
        if(portrait) this.#place(portrait, grid.portrait)
        this.#place(info, grid.info)
        this.#place(units, grid.units)
        if(actions) this.#place(actions, grid.actions)
        if(chain) this.#place(chain, grid.chain)
        content.add(this.#roundBar(), { x: "center", y: "start", offsetY: ROUND_TOP })
        this.#addFlight()
        // DETAILS //
        return Detail.all(...viewDetails(content))
    }

    /** The middle of the first pile of cards shown, in the interface, none when no pile is shown. */
    public pileCenter(): { readonly x: number, readonly y: number }|null {
        for(const pile of this.#piles.values()){
            if(!pile.areaOnLayer(this.#pileArea)) continue
            const { x, y, width, height } = this.#pileArea
            return { x: x + width / 2, y: y + height / 2 }
        }
        return null
    }

    /** The room the arena is drawn in: the whole interface, the panels lying over it. */
    public arenaRoom(): UiRect {
        const { width, height } = this.size()
        return { left: 0, top: 0, right: width, bottom: height }
    }

    /** Where the button of the round ends, from the top of the interface, whatever it says. */
    public get roundBottom(): number {
        return ROUND_TOP + this.#roundHeight()
    }

    /** The zones of the picture of the unit selected and of the panel under it, as built, empty before. */
    public get leftZones(): { readonly picture: UiRect, readonly under: UiRect } {
        const none = { left: 0, top: 0, right: 0, bottom: 0 }
        return { picture: this.#zones?.portrait ?? none, under: this.#zones?.info ?? none }
    }

    /** What the panels leave of the arena between their two columns, as last built, all of it before that. */
    public clearRoom(): UiRect {
        return this.#zones?.clear ?? this.arenaRoom()
    }

    /** Light up what stands for a unit in the panels, or nothing. Lighting the lit one does nothing. */
    public highlight(unit: Unit|null): void {
        if(unit === this.#lit) return
        const unlit = this.#lit ? this.#standsFor.get(this.#lit) : undefined
        const lit = unit ? this.#standsFor.get(unit) : undefined
        // A unit no more highlighted keeps the frame of the selection when it is selected.
        const kept = this.#lit === this.host.active
        const back = kept ? this.#selected : null
        for(const panel of unlit ?? []) panel.background = back
        for(const panel of lit ?? []) panel.background = this.#highlight
        for(const image of (this.#lit ? this.#pictures.get(this.#lit) : undefined) ?? []) image.edge = kept ? PICTURE_EDGE : null
        for(const image of (unit ? this.#pictures.get(unit) : undefined) ?? []) image.edge = PICTURE_EDGE
        this.#lit = unit
    }

    /** Have the list of the units go to a unit, little by little, until it is in sight. */
    public follow(unit: Unit): void {
        this.#followed = unit
        this.#followedAt = this.#units.offset
        this.#revealLit = true
    }

    /** Go on toward the unit followed, once laid out. The player scrolling the list stops it. */
    public frame(dt: number): void {
        if(this.#roundLock > 0){
            this.#roundLock = Math.max(0, this.#roundLock - dt)
            if(this.#roundLock === 0 && this.#roundButton) this.#roundButton.enabled = true
        }
        this.#figure?.sync()
        for(const [scroll, height] of this.#tinyHeights) this.#fitTiny(scroll, height)
        // LIT CARD //
        if(this.#revealLit){
            const lit = this.#litViews.filter(({ unit }) => unit === this.#followed)
            const placed = lit.length > 0 && lit.every(({ view }) => view.bounds.width > 0)
            if(placed) for(const { view } of lit) view.scrollIntoView("start")
            if(placed || !this.host.scene.litCards) this.#revealLit = false
        }
        // LIST //
        const scroll = this.#units
        const panel = this.#followed ? this.#standsFor.get(this.#followed)?.[0] : undefined
        if(!panel || scroll.offset !== this.#followedAt){
            this.#followed = null
            return
        }
        const { y: top, height } = panel.bounds
        // Built again since the last layout: it has no place yet.
        if(height === 0) return
        const room = scroll.bounds.height
        const from = scroll.offset
        const target = top < from ? top : top + height > from + room ? top + height - room : from
        const left = Math.abs(target - from)
        const step = Math.max(1, Math.round(Math.max(FOLLOW_SPEED * dt, left * Math.min(1, FOLLOW_EASE * dt))))
        const offset = from + Math.sign(target - from) * Math.min(step, Math.abs(target - from))
        scroll.offset = offset
        this.#followedAt = scroll.offset
        // At the target, or as far as the list goes.
        if(scroll.offset === target || scroll.offset !== offset) this.#followed = null
    }


    /**
     * The scroll of the units, kept from one build to the next with only its content replaced, so it stays
     * where the player scrolled it while the round plays.
     */
    readonly #units: Scroll

    /** The scroll of the stats of the unit selected, kept the same way. */
    readonly #details: Scroll

    /** The scroll of the journal, kept the same way. */
    readonly #journal: Scroll

    /** Which panels are simplified. */
    readonly #simplified: Record<Simplified, boolean> = { info: true, units: false }

    /** The picture of the unit selected, as last built, none when no unit is. */
    #figure: UnitFigure|null = null

    /** The page shown of the panel of the unit selected, by its place among them. */
    #page = 0

    /** Where the panels lie, as last built, none before that. */
    #zones: BattleGrid|null = null

    /** What tells the deck each card of the unit being planned came from, none when none is planned. */
    #teller: ((card: Card) => number|null)|null = null

    /** The scroll of the chain of the unit selected, kept the same way. */
    readonly #chainScroll: Scroll

    /** The unit the list of the units goes to, none when none. */
    /** The text the button of the round had at the last build, to tell when it changes. */
    #roundKey = ""

    /** How long the button of the round stays disabled, in seconds. */
    #roundLock = 0

    /** The button of the round now shown, none when the round shows a text. */
    #roundButton: Button|null = null

    #followed: Unit|null = null

    /** The mini chains of the units, each in its own scroll, kept from one build to the next. */
    readonly #miniScrolls = new Map<Unit, Scroll>()

    /** How tall the tiny chain of each of these scrolls is, its bar left out. */
    readonly #tinyHeights = new Map<Scroll, number>()

    /** The cards outlined as looked at in the last build, with the unit they belong to. */
    #litViews: { readonly unit: Unit, readonly view: Component }[] = []

    /** Is the card looked at by the unit followed still to be brought into view? */
    #revealLit = false

    /** Where the list stood when it last moved toward it. */
    #followedAt = 0

    /** How many lines the log held at the last build: the journal follows it when it grows. */
    #logRead = 0

    /** How many cards the chain being put together held at the last build: its scroll follows it. */
    #chainRead = 0

    /** The panels standing for each unit, lit up while it is highlighted. */
    readonly #standsFor = new Map<Unit, HoverPanel[]>()

    /** The sprites standing for each unit in the panels, outlined while it is highlighted or selected. */
    readonly #pictures = new Map<Unit, Image[]>()

    /** The unit lit up, none when none. */
    #lit: Unit|null = null

    readonly #pileArea = new Rect()

    /** The piles shown, by the place of their deck. */
    readonly #piles = new Map<number, Component>()

    /** Where the card being drawn lands, none when none is. */
    #landing: Component|null = null

    /** The frame behind what is lit up. */
    #highlight: NineSlice|null = null

    /** The frame behind what stands for the unit selected. */
    #selected: NineSlice|null = null

    /**
     * A panel standing for a unit: its hover highlights the unit, a click on it selects the unit, and it
     * lights up when the unit is highlighted or selected.
     */
    #standingFor(unit: Unit, content: Component): HoverPanel {
        const selected = unit === this.host.active ? this.#selected : null
        const panel = new HoverPanel(this.theme, { background: selected, padding: 1 })
        panel.content = content
        panel.onHover = over => this.host.hoverUnit(unit, over)
        panel.onPick = () => this.actions.choose(unit)
        const panels = this.#standsFor.get(unit) ?? []
        panels.push(panel)
        this.#standsFor.set(unit, panels)
        return panel
    }

    //// The panels ////

    /** The picture of the unit selected: its hearts, itself as on the arena, its statuses and processes. */
    #portrait(unit: Unit): Component {
        const column = new Box("column", { gap: 1, align: "center" })
        if(!onlySolid(unit)) column.add(this.#hearts(unit))
        const { sprites, scene } = this.host
        this.#figure = new UnitFigure(this.theme, sprites, scene, unit, this.host.isSeen(unit))
        column.add(this.#figure)
        const marks = this.#marks(unit, "row", 1)
        if(marks.count > 0) column.add(marks)
        return column
    }

    /** The stats and the journal under the picture, on no frame: simplified, their button alone is left. */
    #infoPanel(): Panel {
        const panel = new Panel(this.theme, { background: null, padding: 0 })
        panel.content = this.#simplifiable("info", () => this.#info())
        return panel
    }

    /** The units, listed whole or with their cards tiny. */
    #unitsPanel(): Panel {
        const list = (): Component => this.#right()
        return this.#panel(this.#simplifiable("units", list, { title: "Unités", reduced: list }))
    }

    /** How tall the panel of the units is to show its whole list, in virtual pixels, for a width. */
    #listedHeight(panel: Panel, width: number): number {
        const inner = width - 2 * panel.padding
        const list = this.#units.content?.measure(inner).preferredHeight ?? 0
        return panel.measure(width).preferredHeight - this.#units.measure(inner).preferredHeight + list
    }

    /** A content under the small button which simplifies it. */
    #simplifiable(which: Simplified, build: () => Component, options: SimplifiableOptions = {}): Simplifiable {
        const widget = new Simplifiable(this.theme, build, { ...options, simplified: this.#simplified[which] })
        widget.onToggle = simplified => {
            this.#simplified[which] = simplified
            // The scrolls of the mini chains are as tall as their cards: they are made again.
            if(which === "units"){
                this.#miniScrolls.clear()
                this.#tinyHeights.clear()
            }
            this.actions.rebuild()
        }
        return widget
    }

    /** Lay a component over a zone. */
    #place(component: Component, zone: UiRect): void {
        component.fixedSize = { width: zone.right - zone.left, height: zone.bottom - zone.top }
        this.layer.content.add(component, { x: "start", y: "start", offsetX: zone.left, offsetY: zone.top })
    }

    /** A panel around what a zone shows, in a frame of wood which lets the arena show through. */
    #panel(content: Component): Panel {
        const wood = this.host.wood
        const framed = wood ? { background: wood.frameTransparent, padding: FRAME_THICKNESS + 1 } : {}
        const panel = new Panel(this.theme, framed)
        panel.content = content
        return panel
    }

    /** The card being drawn, over everything, from the pile built with the hand to its place in it. */
    #addFlight(): void {
        const { scene, sprites } = this.host
        const { flight } = scene
        const place = this.#landing
        if(!flight || !place) return
        const pile = this.#piles.get(flight.deck) ?? null
        const share = (): number => flight.share
        const back = sprites.cardBack(flight.deck)
        const view = new CardFlight(this.theme, flight.card, back, pile, place, share)
        view.deck = flight.deck < 0 ? null : flight.deck
        view.fixedSize = flightSize(this.size())
        this.layer.content.add(view, { x: "start", y: "start" })
    }

    //// The unit selected ////

    /** The draft of the unit selected, none when it is not being planned. */
    #draft(): Draft|undefined {
        const { active, drafts, mode } = this.host
        return active && mode !== "playing" ? drafts.get(active) : undefined
    }

    /** The pages of the unit selected, on paper: its stats, and the journal. */
    #info(): Component {
        const { active } = this.host
        const builds = [
            () => this.#sheet(this.#scroll(this.#details, active ? this.#stats(active) : null)),
            () => this.#journalled(),
        ]
        const pages = INFO_PAGES.map((title, index) => ({ title, build: builds[index] }))
        const tabs = new Tabs(this.theme, pages, { selected: this.#page })
        tabs.onSelect = index => {
            this.#page = index
            this.actions.rebuild()
        }
        return tabs
    }

    /** A content on a sheet of paper, on a plain panel while the paper is not loaded. */
    #sheet(content: Component): Panel {
        const paper = this.host.sprites.paper
        const look = paper ? { background: paperFrame(paper, 1), padding: PAPER_MARGIN / 2 + 3 } : {}
        const sheet = new Panel(this.theme, look)
        sheet.content = content
        return sheet
    }

    /** The icons of the statuses and processes of a unit, each telling when the pointer comes over it. */
    #marks(unit: Unit, direction: "row"|"column", scale: number): StatusProcessList {
        const align = direction === "row" ? "center" : "start"
        const marks = new StatusProcessList(this.theme, this.host.sprites, this.host.scene, {
            onStatusHover: (_unit, status, over) => {
                this.host.hoverUnit(unit, over)
                this.host.hoverThing(unit, unit.statusOf(status.type) ?? NO_PREVIEW, over)
            },
            onProcessHover: (_unit, process, over) => {
                this.host.hoverUnit(unit, over)
                this.host.hoverThing(unit, process, over)
            },
        }, { direction, align, scale })
        marks.unit = unit
        return marks
    }

    /** A content in a scroll kept from one build to the next. */
    #scroll(scroll: Scroll, content: Component|null): Scroll {
        scroll.parent?.remove(scroll)
        scroll.content = content
        return scroll
    }

    /** The log, scrolled to its last line each time it grows. */
    #journalled(): Component {
        const lines = new Box("column", { gap: 3 })
        const { log } = this.host
        // Written on paper, once it is loaded: in ink, told apart from the color of the paper.
        const paper = this.host.sprites.paper
        for(const line of log.slice(-LOG_LINES)){
            lines.add(this.#paragraph(line, paper ? DIM_INK_TEXT : DIM_TEXT, paper ? PAPER_TINT : undefined))
        }
        this.#journal.parent?.remove(this.#journal)
        this.#journal.content = lines
        if(log.length !== this.#logRead) this.#journal.scrollToEnd()
        this.#logRead = log.length
        return this.#sheet(this.#journal)
    }

    /**
     * The belt of the unit planned: a button for each thing it carries, lit when it is to be used at the
     * start of the execution. The hover of one says what it does.
     */
    #belt(draft: Draft): Component {
        const entries = draft.unit.usables.map((carried, index) => ({ carried, index }))
        const views = stacked(entries, entry => entry.carried.usable).map(({ first, members }) => {
            const { usable } = first.carried
            const left = members.reduce((sum, entry) => sum + entry.carried.charges, 0)
            const full = members.length * (usable.charges ?? 1)
            const view = this.#thing(draft.unit, usable, stackUsesText(usable, left, full), countTold(usableText(usable), members.length))
            const active = members.filter(entry => draft.used.has(entry.index)).length
            view.activation = active > 0 ? String(active) : null
            view.spent = members.every(entry => entry.carried.spent)
            // A click uses one more of the stack, and once all that can be are used, none any more.
            view.onPick = () => {
                const next = members.find(entry => !draft.used.has(entry.index) && !entry.carried.spent)
                if(next) this.actions.toggleUsable(next.index)
                else for(const entry of members) if(draft.used.has(entry.index)) this.actions.toggleUsable(entry.index)
            }
            return view
        })
        return this.#bag(views)
    }

    /** The usables of a belt as pictures, the same ones in one, their charges added. */
    #usableViews(unit: Unit, belt: readonly Carried[]): AbsItemIcon[] {
        return stacked(belt, carried => carried.usable).map(({ first, members }) => {
            const { usable } = first
            const left = members.reduce((sum, carried) => sum + carried.charges, 0)
            const full = members.length * (usable.charges ?? 1)
            return this.#thing(unit, usable, stackUsesText(usable, left, full), countTold(usableText(usable), members.length))
        })
    }

    /**
     * An item or a usable as its picture with its uses left, told on hover, as in the journey, and shown
     * over the arena when it has a preview, as what a unit carries.
     */
    #thing(unit: Unit, thing: Usable|Item, uses: string|null, told: Text): AbsItemIcon {
        const view = new AbsItemIcon(this.theme, this.host.sprites, thing.icon, uses ?? "", 1, THING_ICON_SIZE)
        view.detail = told
        view.onHover = over => this.host.hoverThing(unit, thing, over)
        return view
    }

    /** Things in a bag, to add to a column aligned at its start so the bag wraps at the width of the column. */
    #bag(things: readonly Component[]): BagView {
        return new BagView(this.theme, things, this.host.sprites.bag)
    }

    /**
     * The stats of the unit selected, read from its attributes: a stat a modifier changed shows in green
     * above its base, in red below, its base after it. Its items come before, what it carries to use after.
     */
    #stats(unit: Unit): Component {
        const column = new Box("column", { gap: 1 })
        const inked = this.host.sprites.paper !== null
        const dim = inked ? DIM_INK_TEXT : DIM_TEXT
        const plain = inked ? INK_TEXT : undefined
        const up = inked ? STAT_UP_INK : STAT_UP
        const down = inked ? WARNING_INK_TEXT : STAT_DOWN
        if(unit.items.length > 0){
            column.add(this.#label("Objets", dim))
            const items = stacked(unit.items, item => item).map(({ first, members }) => {
                return this.#thing(unit, first, countText(members.length), countTold(described(first, first), members.length))
            })
            column.add(this.#bag(items), { align: "start" })
        }
        for(const stat of statLines(unit)){
            const row = new Box("row", { gap: 2 })
            row.add(this.#label(stat.name, dim), { grow: 1 })
            const color = stat.change === "up" ? up : stat.change === "down" ? down : plain
            row.add(this.#label(stat.value, color))
            if(stat.base) row.add(this.#label(`(${stat.base})`, dim))
            column.add(row)
        }
        // The usables of the unit being planned lie with the actions, to use.
        if(unit.usables.length > 0 && !this.#draft()){
            column.add(this.#bag(this.#usableViews(unit, unit.usables)), { align: "start" })
        }
        return column
    }



    //// Every chain ////

    /**
     * The units in the order they play, from top to bottom, an arrow between two, each with its hearts and
     * its chain, in a scroll: the round and its phase above.
     */
    #right(): Component {
        const { battle, scene, mode, depth } = this.host
        const phase = battle.phase === "over" ? "fin" : mode === "planning" ? "préparation" : "exécution"
        const panel = new Box("column", { gap: 3 })
        panel.add(this.#label(`Profondeur ${depth} · Round ${battle.round} · ${phase}`, CHOSEN_TEXT))
        const column = new Box("column", { gap: 1, align: "stretch" })
        scene.order.filter(unit => scene.alive(unit)).forEach((unit, index) => {
            const shown = scene.of(unit)
            if(index > 0) column.add(new TurnArrow(this.theme), { align: "center" })
            const roots = this.#shownRoots(unit)
            const head = new Box("row", { gap: 2, align: "center" })
            const steps = mode === "playing" ? ` [${shown?.steps ?? 0}]` : ""
            head.add(this.#label(`${unit.name}${steps}`, colorOf(unit)))
            const seen = this.host.isSeen(unit)
            if(!seen) head.add(this.#label("hors de vue", DIM_TEXT))
            const hearts = this.#hearts(unit)
            const crowded = unit.hearts.maxHearts > HEARTS_BESIDE_NAME
            if(!crowded) head.add(hearts)
            const marks = this.#marks(unit, "row", 1)
            if(marks.count > 0) head.add(marks)
            const block = new Box("column", { gap: 1 })
            block.add(head)
            if(crowded) block.add(hearts)
            const showing = this.#shown(unit)
            const place: StripPlace = this.#simplified.units ? { tiny: this.host.sprites } : "mini"
            if(showing === "hand") block.add(this.#openHand(unit, place))
            else if(showing === "chain" || showing === "plan") block.add(this.#scrolled(unit, this.#looked(unit, roots, place)))
            column.add(this.#standingFor(unit, withPicture(this.host.sprites, unit.sprite, block, 2, 1, image => {
                if(unit === this.host.active) image.edge = PICTURE_EDGE
                if(!seen) image.tint = UNSEEN_TINT
                this.#pictures.set(unit, [...this.#pictures.get(unit) ?? [], image])
            })))
        })
        this.#units.parent?.remove(this.#units)
        this.#units.content = column
        panel.add(this.#units, { grow: 1 })
        return panel
    }

    /** What the round is at, framed as the playing controls are, as tall whatever it says. */
    #roundBar(): Component {
        const control = new Box("row", { padding: 0, align: "center" })
        control.add(this.#roundControl(), { align: "stretch" })
        const background = NineSlice.flat(this.theme.white, CONTROLS_FRAME)
        const frame = new Panel(this.theme, { background, padding: 1 })
        frame.content = control
        const width = frame.measure(Infinity).preferredWidth
        frame.fixedSize = { width, height: this.#roundHeight() }
        return frame
    }

    /** How tall the button of the round and its frame are, in virtual pixels. */
    #roundHeight(): number {
        const { font, textScale, button } = this.theme
        return font.lineHeight * textScale + 2 * button.padding + 2
    }

    /** What the round is at: the button of the players, or that it is another's to start. */
    #roundControl(): Component {
        const { mode, launchable, skippable, saysReady, skipTarget } = this.host
        this.#roundButton = null
        if(mode === "planning" && launchable){
            return this.#roundButtonOf(saysReady ? "Prêt" : "Lancer le round", () => this.actions.launch(), CHOSEN_TEXT)
        }
        if(mode !== "planning" && skippable){
            return this.#roundButtonOf(SKIP_TEXT[skipTarget], () => this.actions.skip())
        }
        this.#roundKey = WAITING
        const waiting = new Box("row", { padding: this.theme.button.padding })
        waiting.add(this.#label(WAITING))
        return waiting
    }

    /** The button of the round, disabled for a while when its text is not the one it had at the last build. */
    #roundButtonOf(text: string, activate: () => void, color?: Color): Button {
        if(text !== this.#roundKey){
            this.#roundKey = text
            this.#roundLock = ROUND_BUTTON_LOCK
        }
        const button = this.#button(text, activate, color)
        button.enabled = this.#roundLock <= 0
        this.#roundButton = button
        return button
    }

    /**
     * The chain of a unit as the screen shows it: as it is being read while a round plays, what it read
     * greyed out and what is being looked at marked, and as it is planned otherwise.
     */
    #shownRoots(unit: Unit): StripCard[] {
        const { mode, scene } = this.host
        // The end of the preparation plays its cards before the mode turns to playing: what is lit is shown.
        const replayed = mode === "playing" || scene.litCards?.unit === unit
        const shown = replayed ? scene.of(unit)?.chain : undefined
        if(!shown) return unit.plan.view().map(view => stripOfView(view))
        const lit = scene.litCards?.unit === unit ? scene.litCards : null
        const marks = { cursor: shown.cursor, lit, borrowed: shown.borrowed }
        return new CardChain(shown.cards).view().map(view => stripOfView(view, marks))
    }

    /**
     * A mini chain in a horizontal scroll, as tall as the chain and the bar: a chain too long for the panel
     * scrolls by its bar, and the wheel stays with the list of the units.
     */
    #scrolled(unit: Unit, chain: Component): Component {
        const tiny = this.#simplified.units
        const height = tiny
            ? chain.measure(Infinity).preferredHeight
            : CARD_LOOKS.mini.height + LINK_ROOM + this.theme.scrollbar.width
        // Kept from one build to the next, so a card brought into view stays in it.
        let scroll = this.#miniScrolls.get(unit)
        if(!scroll){
            scroll = new Scroll(this.theme, { axis: "horizontal", width: SCROLL_SIZE, height, wheel: false })
            this.#miniScrolls.set(unit, scroll)
        }
        scroll.parent?.remove(scroll)
        scroll.content = chain
        if(tiny){
            this.#tinyHeights.set(scroll, height)
            this.#fitTiny(scroll, height)
        }
        return scroll
    }

    /** Make room for the bar of a tiny chain only while it overflows, as told by its last layout. */
    #fitTiny(scroll: Scroll, height: number): void {
        scroll.resize(SCROLL_SIZE, height + (scroll.overflows ? this.theme.scrollbar.width : 0))
    }

    /**
     * The chain of a unit to look at, not to change: a click on a card selects the unit, and the hover of a
     * root shows its preview and highlights the unit, since its cards take the hover from what stands for it.
     */
    #looked(unit: Unit, roots: readonly StripCard[], place: StripPlace): Component {
        if(roots.length === 0) return this.#label("(rien)", DIM_TEXT)
        const strip = new ChainStrip(this.theme, roots, place, {
            pick: () => this.actions.choose(unit),
            hoverRoot: (index, over, card) => {
                this.host.hoverRoot(unit, index, over, card)
                this.host.hoverUnit(unit, over)
            },
            deckOf: unit.decks.homeTeller(),
            cross: this.host.sprites.invalidCard,
        })
        if(strip.lit) this.#litViews.push({ unit, view: strip.lit })
        return strip
    }


    //// The hand and after ////

    /** The title of the chain of a unit, with how full it is while it is planned. */
    #chainTitle(unit: Unit): string {
        const draft = this.#draft()
        if(!draft || draft.unit !== unit) return `Chaîne de ${unit.name}`
        return `Chaîne de ${unit.name} : ${draft.chain.size}/${unit.stats.chainSize.value}`
    }

    /** The title of the chain of the unit selected, in its color, over its content. */
    #chainBlock(unit: Unit): Component {
        const block = new Box("column", { gap: 2, align: "stretch" })
        block.add(this.#label(this.#chainTitle(unit), colorOf(unit)))
        block.add(this.#chainContent(unit), { grow: 1 })
        return block
    }

    /**
     * Why the round cannot start, if it cannot, then the chain of the unit selected. It can be changed only
     * while it is planned. Nothing of it shows while a unit draws, nor for a unit that shows its hand.
     */
    #chainContent(unit: Unit): Component {
        const column = new Box("column", { gap: 3 })
        const { warning, mode, scene } = this.host
        if(warning && mode !== "playing") column.add(this.#paragraph(warning, WARNING_TEXT))
        const draft = this.#draft()
        let chain: Component|null = null
        if(!scene.drawer && draft){
            if(draft.chain.size > this.#chainRead) this.#chainScroll.scrollToEnd()
            this.#chainRead = draft.chain.size
            chain = this.#chain(draft, this.#teller!)
        } else if(!scene.drawer && (this.#shown(unit) === "chain" || this.#shown(unit) === "plan")){
            chain = this.#looked(unit, this.#shownRoots(unit), "chain")
        }
        column.add(this.#scroll(this.#chainScroll, chain))
        return column
    }

    /**
     * What the players act with: the bag of what the unit planned carries to use, over the frame of its hand
     * and its decks.
     */
    #actionsBlock(unit: Unit): Component {
        const column = new Box("column", { gap: GAP, align: "stretch" })
        const belted = this.#draft()
        if(belted && belted.unit.usables.length > 0) column.add(this.#belt(belted), { align: "start" })
        const bottom = new Box("row", { gap: GAP, align: "end" })
        bottom.add(this.#heldHand(unit) ?? new Box("row"), { grow: 1 })
        bottom.add(this.#heldDecks(unit, DECKS_ROOM))
        column.add(this.#panel(bottom))
        return column
    }

    /**
     * The hand of the unit selected, none when it is not shown: it shows while it is planned, drawing, or
     * playing for the team of the screen, and to a player who plays it as an enemy.
     */
    #heldHand(unit: Unit): Component|null {
        const { mode, viewpoint, scene } = this.host
        if(scene.drawer) return this.#drawing(scene.drawer, scene.flight)
        const draft = this.#draft()
        if(draft) return this.#hand(draft, this.#teller!)
        const shown = this.#shown(unit)
        if(shown === "hand") return this.#openHand(unit, "hand")
        return shown !== "none" && mode === "playing" && unit.team === viewpoint ? this.#drawing(unit, null) : null
    }

    /**
     * How many cards a unit holds, out of how many, for a hand that is shown, then its decks, in the room
     * the count leaves of one given, in virtual pixels.
     */
    #heldDecks(unit: Unit, given: number): Component {
        const row = new Box("row", { gap: GAP, align: "center" })
        const count = this.#shownHandSize(unit)
        let room = given
        // What the next draw gives, told only to the player who is planning the unit.
        const draft = this.#draft()
        const preview = draft && draft.unit === unit && !this.host.scene.drawer
            ? previewDraw(unit, draft.available.length)
            : null
        if(count !== null){
            // The cards drawn, and in brackets how many would be with room enough in the hand.
            const drawing = preview
                ? ` +${preview.drawn.length}${preview.wanted > preview.drawn.length ? ` (${preview.wanted})` : ""}`
                : ""
            const label = this.#label(`${count}/${unit.stats.handSize.value}${drawing}`, DIM_TEXT)
            room -= label.measure(Infinity).preferredWidth + GAP
            row.add(label)
        }
        row.add(this.#decks(unit, room, preview))
        return row
    }

    /** How many cards the hand of a unit shows, none when it is not shown. */
    #shownHandSize(unit: Unit): number|null {
        const { mode, scene, viewpoint } = this.host
        if(scene.drawer === unit || (mode === "playing" && unit.team === viewpoint)){
            const cards = scene.of(unit)?.hand.length ?? 0
            return scene.flight ? cards - 1 : cards
        }
        const draft = this.#draft()
        if(draft) return draft.available.length
        return this.#showsHand(unit) ? unit.hand.length : null
    }

    /** The hand of a unit as it fills up, the card on its way, if one is, keeping its place. */
    #drawing(unit: Unit, flight: Flight|null): Component {
        const cards = this.host.scene.of(unit)?.hand ?? []
        const hand = new OverflowContainer({ gap: HAND_GAP })
        const deckOf = unit.decks.homeTeller()
        // What the unit plays unlimited is in its hand from the start: the cards drawn come after it.
        const draft = this.#draft()
        const shown = unlimitedShown(unit, draft?.unit === unit ? draft : null)
        for(const card of shown){
            const view = new CardView(this.theme, card, "hand")
            view.unlimited = true
            hand.add(view)
        }
        cards.forEach((card, index) => {
            const view = new CardView(this.theme, card, "hand")
            view.deck = deckOf(card)
            if(flight && index === cards.length - 1){
                view.ghost = true
                this.#landing = view
            }
            hand.add(view)
        })
        return hand
    }

    /** How many cards each deck of a unit holds as it is shown: the scene lags behind only while it plays. */
    #shownDecks(unit: Unit): { readonly decks: readonly SceneDeck[], readonly cursor: number } {
        const { mode, scene } = this.host
        const shown = mode === "planning" && !scene.drawer ? null : scene.of(unit)
        return shown ?? { decks: decksOf(unit), cursor: unit.decks.cursor }
    }

    /**
     * The decks of a unit, each as a pile as large as a card, with the back of its deck: side by side,
     * overlapping when they pass the room given, in virtual pixels. The hover of one says how many cards
     * it holds.
     */
    #decks(unit: Unit, room: number, preview: DrawPreview|null = null): Component {
        const { decks, cursor } = this.#shownDecks(unit)
        const hand = new OverflowContainer({ gap: 1 })
        decks.forEach(({ pile, discard }, index) => {
            const next = decks.length > 1 && index === cursor
            const coming = preview?.drawn.filter(each => each.deck === index) ?? []
            const view = new DeckPile(this.theme, this.host.sprites.cardBack(index), pile, next, coming.length)
            const name = deckName(index, decks.length)
            // The cards the next draw takes from it, by name, a card after a reshuffle being unknown.
            const upcoming = coming.length > 0
                ? ` Prochaines : ${coming.map(each => each.card?.name ?? "?").join(", ")}.`
                : ""
            view.detail = concat(
                name, ` : ${pile} `, CARTE.as("cartes"), `, ${discard} en défausse.${upcoming}`,
            )
            this.#piles.set(index, view)
            hand.add(view)
        })
        const { preferredWidth, preferredHeight } = hand.measure(Infinity)
        hand.fixedSize = { width: Math.min(preferredWidth, room), height: preferredHeight }
        return hand
    }

    /**
     * What a unit shows of its cards. Outside the preparation, its chain. During it, in this order: its chain
     * when it shows it and it holds a card, its plan when it shows its chain and it holds a card, its hand when
     * it shows it, else its chain, empty, when it shows it, else nothing. What a unit shows is what its stats
     * say, but the units of the players are shown to them whole.
     */
    #shown(unit: Unit): "chain"|"plan"|"hand"|"none" {
        const { mode, viewpoint } = this.host
        if(mode !== "planning") return "chain"
        const own = unit.team === viewpoint && unit.controller === "player"
        const showChain = own || unit.stats.showChain.value
        const showHand = own || unit.stats.showHand.value
        if(showChain && unit.chain.cards.length > 0) return "chain"
        if(showChain && unit.plan.cards.length > 0) return "plan"
        if(showHand) return "hand"
        return showChain ? "chain" : "none"
    }

    /** Does a unit show its hand rather than its chain? */
    #showsHand(unit: Unit): boolean {
        return this.#shown(unit) === "hand"
    }

    /**
     * The hearts of a unit in a row: the hover of one says what it is, and highlights the unit, as the
     * block it is in does.
     */
    #hearts(unit: Unit): Component {
        const { scene } = this.host
        const hearts = scene.of(unit)?.hearts ?? unit.hearts.all
        const lit = scene.litHeart?.unit === unit ? scene.litHeart.indexes : []
        const hover = (_heart: Heart, over: boolean): void => this.host.hoverUnit(unit, over)
        return heartsRow(this.theme, hearts, hover, lit, scene.litHeart?.edge)
    }

    /** The hand of a unit, face up: a click on a card selects the unit, and its hover highlights it. */
    #openHand(unit: Unit, place: StripPlace): Component {
        if(unit.hand.length === 0) return this.#label("(main vide)", DIM_TEXT)
        const row = new OverflowContainer({ gap: place === "hand" ? HAND_GAP : 1 })
        const deckOf = unit.decks.homeTeller()
        for(const card of unit.hand){
            const view = typeof place === "string"
                ? new CardView(this.theme, card, place)
                : new TinyCard(this.theme, card, place.tiny)
            if(view instanceof CardView) view.deck = deckOf(card)
            view.dimmed = this.host.isLocked(unit)
            view.onPick = () => this.actions.choose(unit)
            view.onHover = over => this.host.hoverUnit(unit, over)
            row.add(view)
        }
        return row
    }

    /** The chain being put together, its cards linked to what they take, or a word when it is empty. */
    #chain(draft: Draft, deckOf: (card: Card) => number|null): Component {
        const { cards } = draft.chain
        // What is left of the room of the chain, in a place as large as a card, after the last one.
        const remaining = Math.max(0, draft.unit.stats.chainSize.value - draft.chain.size)
        const slot = remaining > 0 ? new SlotView(this.theme, String(remaining)) : null
        if(cards.length === 0){
            const empty = this.#label("Ta chaîne est vide : clique ta main.", DIM_TEXT)
            const width = empty.measure(Infinity).preferredWidth
            empty.fixedSize = { width, height: CARD_LOOKS.chain.height + LINK_ROOM }
            const row = new Box("row", { gap: 2, align: "start" })
            if(slot) row.add(slot)
            row.add(empty)
            return row
        }
        const active = draft.active
        return new FlatStrip(this.theme, cards.map((card, place) => ({ card, active: active[place] })), draft.groups, {
            pick: place => this.actions.remove(place),
            hover: (place, over) => this.host.hoverRoot(draft.unit, draft.rootOf(place), over, cards[place]),
            variant: (place, variant) => this.actions.variant(place, variant),
            deckOf,
        }, slot)
    }

    /**
     * The cards of the hand not placed yet, held as a hand: overlapping when they are too many for its zone,
     * the one pointed at shown whole.
     */
    #hand(draft: Draft, deckOf: (card: Card) => number|null): Component {
        const hand = new OverflowContainer({ gap: HAND_GAP })
        // What the unit plays unlimited comes first, edged in white: a click places a copy, the card stays.
        for(const card of draft.unlimited){
            const view = new CardView(this.theme, card, "hand")
            view.unlimited = true
            // Played already this round: greyed out, and not placed again.
            const used = draft.isUsed(card)
            view.dimmed = used
            if(!used) view.onPick = () => this.actions.pick(card)
            view.onVariant = variant => this.actions.variantTo(variant)
            view.onHover = over => this.host.hoverCard(card, over)
            hand.add(view)
        }
        for(const card of draft.available){
            // A card with variants shows the one chosen: it stands for all of them.
            const shown = draft.shown(card)
            const view = new CardView(this.theme, shown, "hand")
            view.deck = deckOf(card)
            view.onPick = () => this.actions.pick(shown)
            view.onVariant = variant => this.actions.variantTo(variant)
            view.onHover = over => this.host.hoverCard(shown, over)
            hand.add(view)
        }
        return hand
    }

    #paragraph(text: Text, color: Color, backdrop?: Color): Paragraph {
        return new Paragraph(this.theme, text, { color, onLink: this.hearLink, ...backdrop ? { backdrop } : {} })
    }

    #label(text: string, color?: Color): Label {
        return new Label(this.theme, text, color ? { color } : {})
    }

    #button(text: string, activate: () => void, color?: Color): Button {
        const button = new Button(this.theme, color ? this.#label(text, color) : text)
        button.onActivate = activate
        return button
    }
}
