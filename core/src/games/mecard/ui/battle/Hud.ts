import { Color } from "../../../../engine/math"
import { Box, Button, Label, OverflowContainer, NineSlice, Panel, Paragraph, Rect, Scroll } from "../../../../engine/ui"
import type { Component, Image, Layer, LinkListener, Theme } from "../../../../engine/ui"
import { concat, joinText } from "../../../../semantic"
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
import { battleGrid, GAP, sideWidth } from "../hud/BattleGrid"
import type { BattleGrid, UiRect } from "../hud/BattleGrid"
import { CardFlight, flightSize } from "../hud/CardFlight"
import { CARD_LOOKS, CardView } from "../hud/CardView"
import type { CardPlace } from "../hud/CardView"
import { ChainStrip, FlatStrip, LINK_ROOM, stripOfView } from "../hud/ChainStrip"
import type { StripCard } from "../hud/ChainStrip"
import { CardChain } from "../../sim/card/CardChain"

import { DeckPile, PILE_HEIGHT } from "../hud/DeckPile"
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
import { CHOSEN_TEXT, DIM_INK_TEXT, DIM_TEXT, INK_TEXT, STAT_DOWN, STAT_UP, WARNING_TEXT } from "../look/theme"
import { PAPER_MARGIN, paperFrame } from "../look/paper"
import { FRAME_THICKNESS } from "../look/wood"
import type { Wood } from "../look/wood"
import { decksOf } from "./BattleScene"
import type { BattleScene, Flight, SceneDeck } from "./BattleScene"
import { BagView, SLOT_SIZE } from "../hud/BagView"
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

/** What the players do on the panels. */
export interface HudActions {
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
    launch: () => {}, skip: () => {},
}

/**
 * The interface around the arena, in the zones of a {@link battleGrid}, each with its place at every phase:
 * the stats of the unit selected and the journal on the left, its chain, its hand and what is hovered under
 * the arena, the units on the right, its decks under them. Everything is done by clicking cards: no button
 * but the one of the round.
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
        this.#chainScroll = new Scroll(theme, { axis: "horizontal", width: SCROLL_SIZE, height: SCROLL_SIZE })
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
        const grid = this.#grid()
        this.#place(this.#panel(this.#selectedStats()), grid.stats)
        const belted = this.#draft()
        if(belted && belted.unit.usables.length > 0) this.#place(this.#panel(this.#belt(belted)), grid.usables)
        this.#place(this.#panel(this.#journalled()), grid.journal)
        this.#place(this.#panel(this.#right()), grid.units)
        this.#addSelected(grid)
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

    /** The room the arena is drawn in. */
    public arenaRoom(): UiRect {
        return this.#grid().map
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

    //// The zones ////

    /** Where the zones lie: the rows under the arena are as tall as what they show. */
    #grid(): BattleGrid {
        const { width, height } = this.size()
        const { font, scrollbar, textScale } = this.theme
        const padding = this.#panelPadding()
        // The label, the bag wrapping its slots in the width of the zone, and the padding of the panel.
        const frame = this.host.sprites.bag?.border.left ?? 0
        const inside = sideWidth(width) - 2 * (padding + frame)
        const count = stacked(this.#draft()?.unit.usables ?? [], carried => carried.usable).length
        const rows = Math.ceil(count / Math.max(1, Math.floor(inside / SLOT_SIZE)))
        const beltHeight = font.lineHeight * textScale + 1 + rows * SLOT_SIZE + 2 * frame + 2 * padding + 2
        return battleGrid(width, height, {
            chain: CARD_LOOKS.chain.height + LINK_ROOM + scrollbar.width,
            hand: PILE_HEIGHT,
            usables: this.#draft()?.unit.usables.length ? beltHeight : 0,
        })
    }

    /** Lay a component over a zone. */
    #place(component: Component, zone: UiRect): void {
        component.fixedSize = { width: zone.right - zone.left, height: zone.bottom - zone.top }
        this.layer.content.add(component, { x: "start", y: "start", offsetX: zone.left, offsetY: zone.top })
    }

    /** A panel around what a zone shows. */
    #panel(content: Component): Panel {
        const wood = this.host.wood
        const panel = new Panel(this.theme, wood ? { background: wood.frame, padding: FRAME_THICKNESS + 1 } : {})
        panel.content = content
        return panel
    }

    /** The space between the edge of a panel and what it holds: the wood of its frame, once loaded. */
    #panelPadding(): number {
        return this.host.wood ? FRAME_THICKNESS + 1 : this.theme.panel.padding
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

    /**
     * The title of the chain of the unit selected, always in sight, then its stats, scrolling in the room
     * left.
     */
    #selectedStats(): Component {
        const column = new Box("column", { gap: 3 })
        const { active, warning, mode } = this.host
        const draft = this.#draft()
        if(draft){
            const title = `Chaîne de ${draft.unit.name} : ${draft.chain.size}/${draft.unit.stats.chainSize.value}`
            column.add(this.#label(title, colorOf(draft.unit)))
        }
        if(warning && mode !== "playing") column.add(this.#paragraph(warning, WARNING_TEXT))
        this.#details.parent?.remove(this.#details)
        this.#details.content = active ? this.#stats(active) : null
        column.add(this.#details, { grow: 1 })
        return column
    }

    /** The log, scrolled to its last line each time it grows. */
    #journalled(): Component {
        const lines = new Box("column", { gap: 3 })
        const { log } = this.host
        // Written on paper, once it is loaded: in ink.
        const paper = this.host.sprites.paper
        for(const line of log.slice(-LOG_LINES)) lines.add(this.#paragraph(line, paper ? DIM_INK_TEXT : DIM_TEXT))
        this.#journal.parent?.remove(this.#journal)
        this.#journal.content = lines
        if(log.length !== this.#logRead) this.#journal.scrollToEnd()
        this.#logRead = log.length
        const column = new Box("column", { gap: 3 })
        column.add(this.#label("Journal", paper ? INK_TEXT : CHOSEN_TEXT))
        column.add(this.#journal, { grow: 1 })
        if(!paper) return column
        const sheet = new Panel(this.theme, { background: paperFrame(paper, 1), padding: PAPER_MARGIN / 2 + 3 })
        sheet.content = column
        return sheet
    }

    /**
     * The belt of the unit planned: a button for each thing it carries, lit when it is to be used at the
     * start of the execution. The hover of one says what it does.
     */
    #belt(draft: Draft): Component {
        const column = new Box("column", { gap: 1 })
        column.add(this.#label("Utilisables (au début de l'exécution) :", DIM_TEXT))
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
        column.add(this.#bag(views), { align: "start" })
        return column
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
     * above its base, in red below, its base after it. Then its items and its statuses.
     */
    #stats(unit: Unit): Component {
        const column = new Box("column", { gap: 1 })
        column.add(this.#label(`Stats de ${unit.name}`, colorOf(unit)))
        for(const stat of statLines(unit)){
            const row = new Box("row", { gap: 2 })
            row.add(this.#label(stat.name, DIM_TEXT), { grow: 1 })
            const color = stat.change === "up" ? STAT_UP : stat.change === "down" ? STAT_DOWN : undefined
            row.add(this.#label(stat.value, color))
            if(stat.base) row.add(this.#label(`(${stat.base})`, DIM_TEXT))
            column.add(row)
        }
        if(unit.items.length > 0){
            column.add(this.#label("Objets", DIM_TEXT))
            const items = stacked(unit.items, item => item).map(({ first, members }) => {
                return this.#thing(unit, first, countText(members.length), countTold(described(first, first), members.length))
            })
            column.add(this.#bag(items), { align: "start" })
        }
        // The usables of the unit being planned lie in their own zone, to use.
        if(unit.usables.length > 0 && !this.#draft()){
            column.add(this.#label("Utilisables", DIM_TEXT))
            column.add(this.#bag(this.#usableViews(unit, unit.usables)), { align: "start" })
        }
        const shown = this.host.scene.of(unit)?.statuses ?? []
        const statuses = [...unit.statuses.values()].filter(status => shown.some(each => each.type === status.type))
        if(statuses.length > 0) column.add(this.#paragraph(["Statuts : ", ...joinText(statuses, ", ")], DIM_TEXT))
        return column
    }



    //// Every chain ////

    /**
     * The units in the order they play, from top to bottom, an arrow between two, each with its hearts and
     * its chain, in a scroll: the round and its phase above, the button below.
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
            const marks = new StatusProcessList(this.theme, this.host.sprites, scene, {
                onStatusHover: (_unit, status, over) => {
                    this.host.hoverUnit(unit, over)
                    this.host.hoverThing(unit, unit.statusOf(status.type) ?? NO_PREVIEW, over)
                },
                onProcessHover: (_unit, process, over) => {
                    this.host.hoverUnit(unit, over)
                    this.host.hoverThing(unit, process, over)
                },
            }, { direction: "row", align: "center" })
            marks.unit = unit
            if(marks.count > 0) head.add(marks)
            const block = new Box("column", { gap: 1 })
            block.add(head)
            if(crowded) block.add(hearts)
            const showing = this.#shown(unit)
            if(showing === "hand") block.add(this.#openHand(unit, "mini"))
            else if(showing === "chain" || showing === "plan") block.add(this.#scrolled(unit, this.#looked(unit, roots, "mini")))
            column.add(this.#standingFor(unit, withPicture(this.host.sprites, unit.sprite, block, 2, 1, image => {
                if(unit === this.host.active) image.edge = PICTURE_EDGE
                if(!seen) image.tint = UNSEEN_TINT
                this.#pictures.set(unit, [...this.#pictures.get(unit) ?? [], image])
            })))
        })
        this.#units.parent?.remove(this.#units)
        this.#units.content = column
        panel.add(this.#units, { grow: 1 })
        panel.add(this.#roundControl())
        return panel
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
        return this.#label(WAITING, DIM_TEXT)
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
        const height = CARD_LOOKS.mini.height + LINK_ROOM + this.theme.scrollbar.width
        // Kept from one build to the next, so a card brought into view stays in it.
        let scroll = this.#miniScrolls.get(unit)
        if(!scroll){
            scroll = new Scroll(this.theme, { axis: "horizontal", width: SCROLL_SIZE, height, wheel: false })
            this.#miniScrolls.set(unit, scroll)
        }
        scroll.parent?.remove(scroll)
        scroll.content = chain
        return scroll
    }

    /**
     * The chain of a unit to look at, not to change: a click on a card selects the unit, and the hover of a
     * root shows its preview and highlights the unit, since its cards take the hover from what stands for it.
     */
    #looked(unit: Unit, roots: readonly StripCard[], place: CardPlace): Component {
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

    /**
     * Lay out the zones of the unit selected: its chain, its hand and its decks. Its chain can be changed
     * only while it is planned. Its hand shows while it is planned, drawing, or playing for the team of the
     * screen, and to a player who plays it as an enemy.
     */
    #addSelected(grid: BattleGrid): void {
        const { active, mode, viewpoint, scene } = this.host
        const unit = scene.drawer ?? active
        this.#chainScroll.parent?.remove(this.#chainScroll)
        this.#chainScroll.content = null
        if(!unit) return
        this.#place(this.#heldDecks(unit, grid.decks), grid.decks)
        const draft = this.#draft()
        if(scene.drawer){
            this.#place(this.#drawing(scene.drawer, scene.flight), grid.hand)
        } else if(draft){
            // One teller for both: the copies of a card share the decks they came from between them.
            const deckOf = draft.unit.decks.homeTeller()
            if(draft.chain.size > this.#chainRead) this.#chainScroll.scrollToEnd()
            this.#chainRead = draft.chain.size
            this.#chainScroll.content = this.#chain(draft, deckOf)
            this.#place(this.#hand(draft, deckOf), grid.hand)
        } else if(this.#shown(unit) === "hand"){
            this.#place(this.#openHand(unit, "hand"), grid.hand)
        } else if(this.#shown(unit) === "chain" || this.#shown(unit) === "plan"){
            this.#chainScroll.content = this.#looked(unit, this.#shownRoots(unit), "chain")
            if(mode === "playing" && unit.team === viewpoint) this.#place(this.#drawing(unit, null), grid.hand)
        }
        this.#place(this.#chainScroll, grid.chain)
    }

    /**
     * How many cards a unit holds, out of how many, for a hand that is shown, then its decks, in the room of
     * the zone the count leaves.
     */
    #heldDecks(unit: Unit, zone: UiRect): Component {
        const row = new Box("row", { gap: GAP, align: "center" })
        const count = this.#shownHandSize(unit)
        let room = zone.right - zone.left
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
    #openHand(unit: Unit, place: CardPlace): Component {
        if(unit.hand.length === 0) return this.#label("(main vide)", DIM_TEXT)
        const row = new OverflowContainer({ gap: place === "mini" ? 1 : HAND_GAP })
        const deckOf = unit.decks.homeTeller()
        for(const card of unit.hand){
            const view = new CardView(this.theme, card, place)
            view.deck = deckOf(card)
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

    #paragraph(text: Text, color: Color): Paragraph {
        return new Paragraph(this.theme, text, { color, onLink: this.hearLink })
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
