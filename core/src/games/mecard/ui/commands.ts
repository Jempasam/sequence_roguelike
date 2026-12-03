import type { ClipboardPort } from "../../../platform"
import { command, group, named, optional, whole } from "../../../engine/console"
import { plainText } from "../../../semantic"
import type { Arg, Command, CommandContext, Console } from "../../../engine/console"
import { AI_NAMES, aiNamed } from "../sim/ai/catalog"
import type { AiName } from "../sim/ai/catalog"
import { LookaheadAi } from "../sim/ai/LookaheadAi"
import type { Prediction } from "../sim/ai/LookaheadAi"
import type { BattlePlan } from "../sim/ai/UnitController"
import { UnitStats } from "../sim/battle/Unit"
import { Rarity } from "../sim/card/Rarity"
import { ALL_CARDS, ALL_USABLES, ALL_ITEMS } from "../sim/catalog/index"
import { ALL_KITS } from "../sim/catalog/kits"
import { ALL_MONSTERS } from "../sim/catalog/monsters"
import { ALL_PETS } from "../sim/catalog/pets"
import { Heart, insertHeart } from "../sim/heart/Heart"
import { HEART_KINDS } from "../sim/save/catalogNames"
import { deckName } from "../sim/run/deckName"
import type { RunUnitRules } from "../sim/run/RunUnitRules"
import { allRules, MOVES_RULE, SHUFFLE_RULE, smartRule, STRIP_PATH_RULE, STRIP_STEP_RULE } from "../sim/run/unitRules"
import type { UnitRule } from "../sim/run/unitRules"
import { allCards, allyOf, firstDeck, foeOf, hero, heroOf } from "../sim/run/Hero"
import { ARENA_SCALE, arenaBattle, arenaPoint, dummy, duelBattle, enterBattle, teamOf } from "../sim/run/arena"
import type { Side } from "../sim/run/arena"
import { loadBattle, saveBattle } from "../sim/save/battleSave"
import type { BattleSave } from "../sim/save/battleSave"
import type { Team } from "../sim/battle/Team"
import { ALL_FLOORS } from "../sim/catalog/floors"
import { AMBIENT_EFFECTS } from "./travel/ambient/pools"
import type { AmbientOutcome, AmbientStatus } from "./travel/ambient/AmbientPool"
import type { AmbientEffect } from "./travel/ambient/AmbientEffect"
import { allFightTypes } from "../sim/catalog/fightTypes"
import type { FightType } from "../sim/fight/FightType"
import { GHOST_FIGHT, GHOST_REACH, ghostsFor, isGhostFight } from "../sim/fight/GhostFightType"
import { AGGRESSION, AMBUSH } from "../sim/fight/fights"
import { Run } from "../sim/run/Run"
import { allHalts, lootHalts } from "../sim/catalog/halts"
import { allPlaceTypes, infoOf } from "../sim/catalog/places"
import { forge, weave } from "../sim/run/visits"
import type { Attribute } from "../sim/base/Attribute"
import type { Battle } from "../sim/battle/Battle"
import type { Controller, Unit } from "../sim/battle/Unit"
import type { Card } from "../sim/card/Card"
import type { Kit } from "../sim/catalog/kits"
import type { Monster } from "../sim/catalog/monsters"
import { Carried } from "../sim/usable/Usable"
import type { Usable } from "../sim/usable/Usable"
import type { HeartKind } from "../sim/heart/HeartKind"
import type { Item } from "../sim/item/Item"
import type { Hero } from "../sim/run/Hero"
import type { Place } from "../sim/run/Journey"
import type { PlaceType } from "../sim/run/PlaceType"
import type { HaltType } from "../sim/halt/HaltType"
import type { FloorType } from "../sim/floor/Floor"
import type { StatusType } from "../sim/status/Status"
import { STATUS_TYPES } from "../sim/status/statusTypes"
import { MINE_HAZARD } from "../sim/hazard/subs/Mine"
import { Rng } from "../sim/base/Rng"
import { COOP_SEATS, ENEMY_SEATS, FIXED_SEATS, randomSeats } from "../sync/run/Seats"
import type { SeatMode, SeatPolicy } from "../sync/run/Seats"
import { wrapHue } from "../sync/chat/ChatMessage"
import type { ChatAuthor } from "../sync/chat/ChatMessage"
import { hueOfName } from "../sync/lobby/Profile"

import { chainText, heartsText } from "./describe"
import { placeTransitions } from "./travel/placeLooks"
import { ARENA_STYLES } from "./look/arenaStyles"
import { shippedParallaxes, shippedPictures } from "./look/visualPath"
import { visual } from "../sim/base/Visual"
import type { Visual } from "../sim/base/Visual"
import { DamageType } from "../sim/battle/DamageType"

/** What the commands of Dungeon of the Mecard run with: the run, its battle, the screen to build again. */
export interface MecardContext extends CommandContext {
    /** Is a run started? Not at the main menu, where the run and the battle held are not played. */
    readonly playing: boolean

    /** The run being played. */
    readonly run: Run

    /** The battle being fought. */
    readonly battle: Battle

    /** The rules changing the units of each battle of the run being played. */
    readonly unitRules: RunUnitRules

    /** Build the screen again, after a command changed the battle. */
    refresh(): void

    /** Hear that cards left the hand of a unit: the chain planned for it, maybe holding them, starts over. */
    handChanged(unit: Unit): void

    /** Fight the current floor again, in a new battle. */
    newBattle(): void

    /** Fight a battle made apart, in place of the one being fought, or from the map. */
    playBattle(battle: Battle): void

    /** The clipboard of the system, none when it has none. */
    readonly clipboard: ClipboardPort|null

    /** Start a new run, from its first floor. */
    restart(): void

    /** Go to a place the party may go to next: its fight, or its visit. */
    go(place: Place): void

    /** Show the map of the journey, the battle or the visit open left. */
    showMap(): void

    /** Visit a halt where the party stands, without going anywhere. */
    visit(type: HaltType): void

    /** Open the bench of the characters, where they are animated and dressed for a try. */
    showPnj(): void

    /** Open the bench of the forearm of the halts, where it points at the pointer for a try. */
    showArm(): void

    /**
     * Open the catalogue of the cards, hearts, monsters and the rest of the game: all of it, or only what the
     * player found.
     */
    showLibrary(playerOnly: boolean): void

    /** Forget all that the player found. @returns How many entries were forgotten. */
    clearCatalog(): number

    /** Open the bench of conversions: what a card, a monster, a pet, a kit or a booster becomes as another kind. */
    showConverter(): void

    /** Open the bench of the parallaxes, on the one a visual names, for a try. */
    showParallax(parallax: Visual): void

    /** Open the bench of the sprites of the units, on the one a visual names, the first for none, for a try. */
    showSprites(sprite: Visual|null): void

    /** Open the bench of the animations of the blows, on the one a visual names, none for the area as it is. */
    showAnim(blow: Visual|null): void

    /** Play a transition over the screen, for a try, telling its middle and its end. */
    playTransition(transition: Visual, duration: number, reverse: boolean): void

    /**
     * Start ambient effects at once on the map or the arena shown, for a try.
     *
     * @throws {@link Error} When neither is shown.
     */
    ambient(effects: readonly AmbientEffect[]): AmbientOutcome[]

    /**
     * Open the game to others, printing the code they connect with.
     *
     * @param mode - What they are given to play, none for others that only watch.
     * @throws {@link Error} When the game cannot be hosted now.
     */
    hostGame(mode: SeatMode|null, policy: SeatPolicy): void

    /**
     * Leave this game for the one hosted under a code.
     *
     * @param guest - Does the player come to play, rather than to watch?
     * @throws {@link Error} With no network.
     */
    connect(code: string, guest: boolean): void

    /**
     * Open a group chat on a session of its own, and show it.
     *
     * @param code - The code of the room to join, none when hosting.
     * @throws {@link Error} With no network, or when a chat is open already.
     */
    openChat(role: "host"|"join", code: string|null, author: ChatAuthor): void

    /** Close the group chat, if one is open. */
    leaveChat(): void
}

/** What the game gives the context of the commands, read at each command. */
export interface MecardHost extends Omit<MecardContext, "run"|"battle"|"playing"> {
    readonly playing: boolean
    readonly run: Run
    readonly battle: Battle
}

/**
 * The context of the commands, reading the game at each command, so a command acts on the run and the
 * battle of the moment, however many the game went through.
 */
export class LiveContext implements MecardContext {


    constructor(
        /** The game, read each time. */
        public readonly host: () => MecardHost,
    ){}


    public get playing(): boolean { return this.host().playing }
    public get run(): Run { return this.host().run }
    public get battle(): Battle { return this.host().battle }
    public get unitRules(): RunUnitRules { return this.host().unitRules }
    public print(text: string): void { this.host().print(text) }
    public refresh(): void { this.host().refresh() }
    public handChanged(unit: Unit): void { this.host().handChanged(unit) }
    public newBattle(): void { this.host().newBattle() }
    public playBattle(battle: Battle): void { this.host().playBattle(battle) }
    public get clipboard(): ClipboardPort|null { return this.host().clipboard }
    public restart(): void { this.host().restart() }
    public go(place: Place): void { this.host().go(place) }
    public showMap(): void { this.host().showMap() }
    public visit(type: HaltType): void { this.host().visit(type) }
    public showPnj(): void { this.host().showPnj() }
    public showArm(): void { this.host().showArm() }
    public showLibrary(playerOnly: boolean): void { this.host().showLibrary(playerOnly) }
    public clearCatalog(): number { return this.host().clearCatalog() }
    public showConverter(): void { this.host().showConverter() }
    public showParallax(parallax: Visual): void { this.host().showParallax(parallax) }
    public showSprites(sprite: Visual|null): void { this.host().showSprites(sprite) }
    public showAnim(blow: Visual|null): void { this.host().showAnim(blow) }
    public playTransition(transition: Visual, duration: number, reverse: boolean): void {
        this.host().playTransition(transition, duration, reverse)
    }
    public ambient(effects: readonly AmbientEffect[]): AmbientOutcome[] { return this.host().ambient(effects) }
    public hostGame(mode: SeatMode|null, policy: SeatPolicy): void { this.host().hostGame(mode, policy) }
    public connect(code: string, guest: boolean): void { this.host().connect(code, guest) }
    public openChat(role: "host"|"join", code: string|null, author: ChatAuthor): void {
        this.host().openChat(role, code, author)
    }
    public leaveChat(): void { this.host().leaveChat() }
}


//// What the commands know of the game ////

/** How many hearts a heal gives when none is said: a heart. */
const DEFAULT_HEAL = 2

/** A plan as the console says it: its cards, then its usables. */
function planText(plan: BattlePlan): string {
    const cards = plan.chain.cards.map(card => card.name).join(", ") || "rien"
    const usables = (plan.usables ?? []).map(carried => carried.usable.name)
    return usables.length > 0 ? `${cards} (usables : ${usables.join(", ")})` : cards
}

/** What a lookahead guessed of the others and chose, a line per group of levels. */
function predictionLines({ unit, view, groups, plan }: Prediction): string[] {
    const lines = [`IA de ${unit.name} (round ${view.round}) : joue ${planText(plan)}`]
    for(const group of groups){
        const levels = group.levels.length > 1 ? `niveaux ${group.levels.join(", ")}` : `niveau ${group.levels[0]}`
        const others = [...group.plans].map(([index, guessed]) => `${view.units[index].name} → ${planText(guessed)}`)
        lines.push(`  prédit (${levels}) : ${others.join(" ; ") || "personne"}`)
    }
    return lines
}

/** How many names a line of a list holds, so it stays within the console. */
const NAMES_PER_LINE = 6

/** A status a command puts on a unit: its kind, and the level it takes when none is said. */
interface StatusMaker {
    readonly type: StatusType

    /** What the level stands for, none when the status takes none. */
    readonly amount: string|null
    readonly fallback: number
}

/** The statuses a command puts on a unit: every kind of status, but what lies on the ground, at a level of 2. */
const STATUS_MAKERS: readonly StatusMaker[] = STATUS_TYPES
    .filter(type => type !== MINE_HAZARD)
    .map(type => ({ type, amount: "niveau", fallback: 2 }))

/** The name of a stat of a unit, as typed. */
type AttributeName = keyof UnitStats

/** Stats as a unit starts with, to tell which hold a number and which a yes or no. */
const FRESH_STATS = new UnitStats()

/** The stats of a unit, in the order they are written. */
const ATTRIBUTES = Object.keys(FRESH_STATS) as AttributeName[]

/** Does a stat hold a yes or no rather than a number? */
function isFlag(name: unknown): boolean {
    return typeof FRESH_STATS[name as AttributeName].base === "boolean"
}

/** The word a name is typed as: its spaces made `_`, since a line splits on spaces. */
function wordOf(name: string): string {
    return name.replaceAll(" ", "_")
}


//// Arguments ////

/** The message of a command that needs a run started, told at the main menu. */
const NOT_PLAYING = "Aucune partie démarrée : lance une partie depuis le menu."

/** An argument read only once a run is started, the error saying so before. */
function whilePlaying<T>(arg: Arg<MecardContext, T>): Arg<MecardContext, T> {
    return {
        complete: (ctx, before) => ctx.playing ? arg.complete(ctx, before) : [],
        read: (ctx, word, before) => ctx.playing ? arg.read(ctx, word, before) : new Error(NOT_PLAYING),
    }
}

/** A command that runs only once a run is started, the error saying so before. */
function whilePlayingCommand<P>(each: Command<MecardContext, P>): Command<MecardContext, P> {
    return {
        ...each,
        complete: (ctx, args) => ctx.playing ? each.complete(ctx, args) : [],
        parse: (ctx, args) => ctx.playing ? each.parse(ctx, args) : new Error(NOT_PLAYING),
    }
}

const UNIT: Arg<MecardContext, Unit> = whilePlaying(
    named("l'unité", ctx => ctx.battle.living, unit => wordOf(unit.name)),
)
const HERO: Arg<MecardContext, Hero> = whilePlaying(
    named("le héros", ctx => ctx.run.heroes, hero => wordOf(hero.name)),
)
const CARD: Arg<MecardContext, Card> = named("la carte", () => ALL_CARDS, card => wordOf(card.name))
const ITEM: Arg<MecardContext, Item> = named("l'objet", () => ALL_ITEMS, item => wordOf(item.name))
const HEART: Arg<MecardContext, HeartKind> = named("le cœur", () => HEART_KINDS, kind => wordOf(kind.name))
const MONSTER: Arg<MecardContext, Monster> = named("le monstre", () => ALL_MONSTERS, monster => wordOf(monster.name))
const RARITY: Arg<MecardContext, Rarity> = named("la rareté", () => Rarity.ALL, rarity => rarity.name)
const STATUS: Arg<MecardContext, StatusMaker> = named("le statut", () => STATUS_MAKERS, maker => wordOf(maker.type.name))
const ATTRIBUTE: Arg<MecardContext, AttributeName> = named("l'attribut", () => ATTRIBUTES, name => name)

/** A card among those of the unit or the hero read just before it: its hand, its pile. */
function cardAmong<T>(cardsOf: (owner: T) => readonly Card[]): Arg<MecardContext, Card> {
    return named("la carte", (_, before) => {
        const owner = before.at(-1) as T|undefined
        return owner ? [...new Set(cardsOf(owner))] : []
    }, card => wordOf(card.name))
}

/** A card of the deck of the hero read first, whatever was read after it. */
const HERO_CARD: Arg<MecardContext, Card> = named("la carte", (_, [hero]) => {
    return hero ? [...new Set(allCards(hero as Hero))] : []
}, card => wordOf(card.name))

/** The deck of a hero holding every card given, the first when none does: what acts on it then says so. */
function deckHolding(hero: Hero, cards: readonly Card[]): Card[] {
    return hero.decks.find(deck => cards.every(card => deck.includes(card))) ?? firstDeck(hero)
}

/** The word a place the party may go to is typed as: its name, then its rank among those, from 1. */
function placeWord(place: Place, rank: number): string {
    return `${wordOf(infoOf(place).name)}_${rank + 1}`
}

/** A place the party may go to next, typed by its name and its rank among those. */
const NEXT_PLACE: Arg<MecardContext, Place> = {
    complete: ctx => ctx.run.travel.next.map(placeWord),
    read: (ctx, word) => {
        if(word === undefined) return new Error("Il manque le lieu.")
        const lower = word.toLowerCase()
        const place = ctx.run.travel.next.find((each, rank) => placeWord(each, rank).toLowerCase() === lower)
        return place ?? new Error(`Le lieu « ${word} » n'est pas un lieu où aller.`)
    },
}

/** The halts, as `travel visit` opens them. */
/** The word a sort of place is typed as: its name. */
function typeWord(type: PlaceType): string {
    return wordOf(type.name)
}

const VISIT: Arg<MecardContext, HaltType> = named("la halte", allHalts, typeWord)
const FLOOR: Arg<MecardContext, FloorType> = named("l'étage", () => ALL_FLOORS, type => wordOf(type.name))
const EFFECT: Arg<MecardContext, AmbientEffect> = named("l'effet", () => AMBIENT_EFFECTS, effect => effect.id)

/** What is told of an ambient effect asked to start. */
const AMBIENT_STATUS_TEXT: Record<AmbientStatus, string> = {
    started: "lancé",
    unplayable: "impossible ici",
    failed: "rien à jouer (sprites pas chargés ?)",
}

const FIGHT: Arg<MecardContext, FightType> =named("le combat", allFightTypes, type => type.id)
const ARENA_LOOK: Arg<MecardContext, string> = named("le décor",
    () => Object.keys(ARENA_STYLES), key => key)
const KIT: Arg<MecardContext, Kit> = named("le kit", () => ALL_KITS, kit => wordOf(kit.name))
const PET: Arg<MecardContext, Monster> = named("le familier", () => ALL_PETS, pet => wordOf(pet.name))
const USABLE: Arg<MecardContext, Usable> = named("l'utilisable", () => ALL_USABLES, each => wordOf(each.name))

/** Who plays a character: the players, or a bot. */
const CONTROLLER: Arg<MecardContext, Controller> = named("le contrôle", () => ["player", "bot"] as const,
    controller => controller === "player" ? "joueur" : "bot")

/** An AI of the catalog, as `battle bot` takes it. */
const AI: Arg<MecardContext, AiName> = named("l'IA", () => AI_NAMES, name => name)

/** A smart AI of the catalog, as the rule giving one takes it. */
const SMART_AI: Arg<MecardContext, AiName> = named("l'IA smart",
    () => AI_NAMES.filter(name => name.startsWith("smart")), name => name)

/** The cards a rule takes out of the decks, with the rule that does. */
const STRIPPED = named("la carte à retirer", () => [
    { word: "avancer", rule: STRIP_STEP_RULE },
    { word: "chemin", rule: STRIP_PATH_RULE },
], each => each.word)

/** What the others are given to play in a game hosted, none when they only watch. */
const HOST_MODE = named("le mode", () => [
    { word: "spectate", seats: null },
    { word: "coop", seats: COOP_SEATS },
    { word: "enemy", seats: ENEMY_SEATS },
] as const, mode => mode.word)

/** How what the others are given is picked: the first free, or any, the numbers of the run left alone. */
const FIXED_SEATING = { word: "fixed", policy: (): SeatPolicy => FIXED_SEATS }
const RANDOM_SEATING = {
    word: "random", policy: (run: Run): SeatPolicy => randomSeats(new Rng(run.rng.state)),
}
const SEATING = named("la répartition", () => [FIXED_SEATING, RANDOM_SEATING], seating => seating.word)

/** The code of a game hosted, as its host printed it. */
const ROOM_CODE: Arg<MecardContext, string> = {
    complete: () => [],
    read: (_, word) => word ?? new Error("Il manque le code de la partie."),
}

/** Why a player connects to a game. */
const INTENT = named("l'intention", () => [
    { word: "spectate", guest: false },
    { word: "play", guest: true },
] as const, intent => intent.word)

/** The name a player speaks by in a chat: one word, as the console reads words. */
const CHAT_NAME: Arg<MecardContext, string> = {
    complete: () => [],
    read: (_, word) => word ?? "Joueur",
}

/** The hue a player speaks in, in a chat: a number of degrees, the one of the name by default. */
const CHAT_HUE: Arg<MecardContext, number|null> = optional({
    complete: () => [],
    read: (_, word) => {
        if(word === undefined) return new Error("Il manque la teinte.")
        const value = Number(word)
        return Number.isFinite(value) ? wrapHue(value) : new Error("La teinte : un nombre de degrés (0 à 360).")
    },
} as Arg<MecardContext, number|null>, null)

/** Who speaks in a chat, from the words typed. */
function authorOf(name: string, hue: number|null): ChatAuthor {
    return { name, hue: hue ?? hueOfName(name) }
}

/** A character of the party other than the one read first. */
const OTHER_HERO: Arg<MecardContext, Hero> = named("le héros", (ctx, [first]) => {
    return ctx.run.heroes.filter(each => each !== first)
}, each => wordOf(each.name))

/** A status the unit read just before it holds. */
const HELD_STATUS: Arg<MecardContext, StatusType> = named("le statut", (_, [unit]) => {
    return unit ? [...(unit as Unit).statuses.keys()] : []
}, type => wordOf(type.name))

/** The value an attribute read just before it takes: a number, or a yes or no. */
const ATTRIBUTE_VALUE: Arg<MecardContext, number|boolean> = {
    complete: (_, [, name]) => isFlag(name) ? ["oui", "non"] : [],
    read: (_, word, [, name]) => {
        if(word === undefined) return new Error("Il manque la valeur.")
        if(isFlag(name)){
            const lower = word.toLowerCase()
            if(["oui", "true", "1"].includes(lower)) return true
            if(["non", "false", "0"].includes(lower)) return false
            return new Error("La valeur : oui ou non.")
        }
        const value = word.toLowerCase() === "infini" ? Infinity : Number(word)
        return Number.isFinite(value) || value === Infinity ? value : new Error("La valeur : un nombre.")
    },
}


//// Text ////

/** The names of cards, the copies counted: `Pas ×3, Recul`. */
function countedNames(cards: readonly Card[]): string[] {
    const counts = new Map<string, number>()
    for(const card of cards) counts.set(card.name, (counts.get(card.name) ?? 0) + 1)
    return [...counts].map(([name, count]) => count > 1 ? `${name} ×${count}` : name)
}

/** Print names under a title, a few on each line, `(rien)` when there are none. */
function printNames(ctx: MecardContext, title: string, names: readonly string[]): void {
    if(names.length === 0){
        ctx.print(`${title} : (rien)`)
        return
    }
    for(let i = 0; i < names.length; i += NAMES_PER_LINE){
        const line = names.slice(i, i + NAMES_PER_LINE).join(", ")
        ctx.print(i === 0 ? `${title} : ${line}` : `  ${line}`)
    }
}

/** A unit on one line: its team, hearts, place and statuses. */
function unitLine(unit: Unit): string {
    const statuses = [...unit.statuses.values()].join(", ")
    return `${wordOf(unit.name)} (${unit.team.name}) ${heartsText(unit)} en ${unit.position}${statuses ? ` · ${statuses}` : ""}`
}

/** Each heart, empty ones told: `rouge, rouge vide, bouclier`. */
function heartList(hearts: readonly Heart[]): string {
    return hearts.join(", ") || "(aucun)"
}



/** Take one copy of a card out of cards, and say whether it was there. */
function takeOut(cards: Card[], card: Card): boolean {
    const index = cards.lastIndexOf(card)
    if(index >= 0) cards.splice(index, 1)
    return index >= 0
}


//// Commands ////

/** The commands that tell what the game holds and change the cards: `card`, `item`, `status`, ... */
function catalogCommands(): Record<string, Command<MecardContext, unknown>> {
    return {
        card: group("card", "les cartes du jeu.", {
            list: command("card list [rareté] : liste les cartes, d'une rareté ou toutes.", [optional(RARITY, null)],
                (ctx, rarity) => {
                    for(const card of ALL_CARDS){
                        if(!rarity || card.rarity === rarity) ctx.print(`${wordOf(card.name)} (${card.rarity}) : ${plainText(card.description)}`)
                    }
                }),
            info: command("card info <carte> : décrit une carte.", [CARD], (ctx, card) => {
                ctx.print(`${card.name} (${card.rarity}) : ${plainText(card.description)}`)
                ctx.print(`Donne ${card.output.name}${card.input ? `, prend ${card.input.name}` : ""}.`)
                if(card.contents) ctx.print(`Contient ${card.contents.join(", ")}.`)
            }),
        }),
        item: group("item", "les objets.", {
            list: command("item list : liste les objets.", [], ctx => {
                for(const item of ALL_ITEMS) ctx.print(`${wordOf(item.name)} : ${plainText(item.description)}`)
            }),
            give: command("item give <unité> <objet> : équipe une unité pour ce combat.", [UNIT, ITEM],
                (ctx, unit, item) => {
                    ctx.battle.equip(unit, item)
                    ctx.print(`${item.name} équipé sur ${unit.name}.`)
                    ctx.refresh()
                }),
        }),
        status: group("status", "les statuts des unités.", {
            list: command("status list : liste les statuts.", [], ctx => {
                for(const maker of STATUS_MAKERS){
                    const amount = maker.amount ? ` [${maker.amount}, ${maker.fallback} par défaut]` : ""
                    ctx.print(`${wordOf(maker.type.name)}${amount}`)
                }
            }),
            add: command("status add <unité> <statut> [nombre] : met un statut.",
                [UNIT, STATUS, optional(whole("le nombre", 1), null)], (ctx, unit, maker, amount) => {
                    ctx.battle.applyStatus(unit, maker.type, amount ?? maker.fallback)
                    ctx.print(`${unit.name} : ${unit.statusOf(maker.type)?.toString() ?? "rien"}.`)
                    ctx.refresh()
                }),
            remove: command("status remove <unité> <statut> : retire un statut.", [UNIT, HELD_STATUS],
                (ctx, unit, type) => {
                    ctx.battle.removeStatus(unit, type)
                    ctx.print(`${unit.name} n'a plus ${type.name}.`)
                    ctx.refresh()
                }),
        }),
        heart: group("heart", "les cœurs.", {
            list: command("heart list : liste les sortes de cœurs.", [], ctx => {
                for(const kind of HEART_KINDS){
                    ctx.print(`${wordOf(kind.name)} : ${plainText(kind.description)}`)
                }
            }),
            add: command("heart add <unité> <cœur> : donne un cœur plein.", [UNIT, HEART], (ctx, unit, kind) => {
                unit.hearts.give(new Heart(kind))
                ctx.print(`${unit.name} : ${heartList(unit.hearts.all)}.`)
                ctx.refresh()
            }),
        }),
        monster: group("monster", "les sortes de monstres.", {
            list: command("monster list : liste les monstres.", [], ctx => {
                for(const monster of ALL_MONSTERS){
                    ctx.print(`${wordOf(monster.name)} : ${monster.hearts} cœurs, ${monster.draw} cartes par round`)
                }
            }),
            info: command("monster info <monstre> : décrit un monstre et la boucle de son deck.", [MONSTER],
                (ctx, monster) => {
                    ctx.print(`${monster.name} : ${monster.hearts} cœurs, ${monster.draw} cartes par round.`)
                    for(let i = 0; i < monster.cards.length; i += monster.draw){
                        const round = monster.cards.slice(i, i + monster.draw).map(card => card.name)
                        ctx.print(`  Round ${i / monster.draw + 1} : ${round.join(", ")}`)
                    }
                }),
        }),
    }
}

/** The commands acting on the units of the battle: `unit`, `attr`, `hand`, `deck`, `battle`. */
function battleCommands(): Record<string, Command<MecardContext, unknown>> {
    return {
        process: group("process", "les processus en cours.", {
            list: command("process list : liste les processus en cours de chaque unité.", [], ctx => {
                const going = ctx.battle.living.filter(unit => unit.processes.length > 0)
                for(const unit of going) ctx.print(`${wordOf(unit.name)} : ${unit.processes.join(", ")}`)
                if(going.length === 0) ctx.print("Aucun processus en cours.")
            }),
        }),
        unit: group("unit", "les unités du combat.", {
            list: command("unit list : liste les unités, leurs cœurs et leur place.", [], ctx => {
                for(const unit of ctx.battle.living) ctx.print(unitLine(unit))
            }),
            info: command("unit info <unité> : décrit une unité.", [UNIT], (ctx, unit) => {
                const who = unit.controller === "player" ? "joueur" : "bot"
                ctx.print(`${unit.name} : ${unit.team.name}, ${who}${unit.vanishing ? ", temporaire" : ""}.`)
                ctx.print(`En ${unit.position}, regarde ${unit.direction}.`)
                ctx.print(`Cœurs ${heartsText(unit)} : ${heartList(unit.hearts.all)}.`)
                const statuses = [...unit.statuses.values()].map(String)
                ctx.print(`Statuts : ${statuses.join(", ") || "(aucun)"}.`)
                ctx.print(`Objets : ${unit.items.map(item => item.name).join(", ") || "(aucun)"}.`)
                ctx.print(`Main ${unit.hand.length} · pioche ${unit.decks.piles.length} · défausse ${unit.decks.discards.length} · étapes restantes ${unit.stepsLeft}.`)
                const plan = ctx.battle.planOf(unit)
                if(plan) ctx.print(`Chaîne : ${chainText(plan.view())}.`)
            }),
            heal: command("unit heal <unité> [cœurs] : soigne, d'un cœur par défaut.",
                [UNIT, optional(whole("les cœurs", 1), DEFAULT_HEAL)], (ctx, unit, halves) => {
                    unit.hearts.heal(halves)
                    ctx.print(`${unit.name} : ${heartsText(unit)}.`)
                    ctx.refresh()
                }),
            damage: command("unit damage <unité> <cœurs> : blesse.", [UNIT, whole("les cœurs", 1)],
                (ctx, unit, halves) => {
                    unit.hearts.damage(halves, DamageType.PHYSICAL, null)
                    ctx.print(`${unit.name} : ${heartsText(unit)}.`)
                    ctx.refresh()
                }),
            kill: command("unit kill <unité> : tue l'unité.", [UNIT], (ctx, unit) => {
                unit.hearts.slay(null)
                ctx.print(`${unit.name} est mort.`)
                ctx.refresh()
            }),
        }),
        attr: group("attr", "les attributs des unités, que les objets et les statuts modifient.", {
            list: command("attr list <unité> : liste les attributs, leur valeur et leur base.", [UNIT], (ctx, unit) => {
                for(const name of ATTRIBUTES) ctx.print(`${name} : ${unit.stats[name]}`)
            }),
            set: command("attr set <unité> <attribut> <valeur> : change la base d'un attribut.",
                [UNIT, ATTRIBUTE, ATTRIBUTE_VALUE], (ctx, unit, name, value) => {
                    const attribute = unit.stats[name] as Attribute<number|boolean>
                    attribute.base = value
                    ctx.print(`${unit.name} : ${name} vaut ${unit.stats[name]}.`)
                    ctx.refresh()
                }),
        }),
        hand: group("hand", "les mains des unités.", {
            list: command("hand list [unité] : montre la main d'une unité, ou de toutes.", [optional(UNIT, null)],
                (ctx, unit) => {
                    for(const each of unit ? [unit] : ctx.battle.living){
                        printNames(ctx, `${wordOf(each.name)} (${each.hand.length}/${each.stats.handSize.value})`, countedNames(each.hand))
                    }
                }),
            add: command("hand add <unité> <carte> : met une carte dans la main.", [UNIT, CARD], (ctx, unit, card) => {
                unit.hand.push(card)
                ctx.print(`${card.name} dans la main de ${unit.name}.`)
                ctx.refresh()
            }),
            remove: command("hand remove <unité> <carte> : retire une carte de la main.",
                [UNIT, cardAmong((unit: Unit) => unit.hand)], (ctx, unit, card) => {
                    takeOut(unit.hand, card)
                    ctx.print(`${card.name} retirée de la main de ${unit.name}.`)
                    ctx.handChanged(unit)
                    ctx.refresh()
                }),
            discard: command("hand discard <unité> [carte] : défausse une carte, ou toute la main.",
                [UNIT, optional(cardAmong((unit: Unit) => unit.hand), null)], (ctx, unit, card) => {
                    const cards = card ? [card] : [...unit.hand]
                    for(const each of cards) if(takeOut(unit.hand, each)) unit.decks.discard(each)
                    ctx.print(`${unit.name} défausse ${cards.length} carte${cards.length > 1 ? "s" : ""}.`)
                    ctx.handChanged(unit)
                    ctx.refresh()
                }),
            clear: command("hand clear <unité> : vide la main, les cartes perdues.", [UNIT], (ctx, unit) => {
                unit.hand.length = 0
                ctx.print(`La main de ${unit.name} est vide.`)
                ctx.handChanged(unit)
                ctx.refresh()
            }),
            draw: command("hand draw <unité> [nombre] : pioche, une carte par défaut, main pleine ou non.",
                [UNIT, optional(whole("le nombre", 1), 1)], (ctx, unit, count) => {
                    const drawn: Card[] = []
                    for(let i = 0; i < count; i++){
                        const next = unit.decks.draw(ctx.battle.rng)
                        if(!next) break
                        unit.hand.push(next.card)
                        drawn.push(next.card)
                    }
                    printNames(ctx, `${unit.name} pioche`, drawn.map(card => card.name))
                    ctx.refresh()
                }),
        }),
        deck: group("deck", "les pioches et les défausses des unités.", {
            list: command("deck list <unité> : montre chaque pioche, la prochaine carte d'abord, et sa défausse.", [UNIT],
                (ctx, unit) => {
                    if(unit.decks.all.length === 0) ctx.print(`${unit.name} n'a aucun deck.`)
                    unit.decks.all.forEach((deck, index) => {
                        const head = unit.decks.all.length > 1 ? `${deckName(index, unit.decks.all.length)} · ` : ""
                        const next = [...deck.pile].reverse().map(card => card.name)
                        printNames(ctx, `${head}Pioche (${deck.pile.length})`, next)
                        printNames(ctx, `${head}Défausse (${deck.discard.length})`, deck.discard.map(card => card.name))
                    })
                }),
            add: command("deck add <unité> <carte> : met une carte sur la première pioche.", [UNIT, CARD],
                (ctx, unit, card) => {
                    const [first] = unit.decks.all
                    if(!first){
                        ctx.print(`${unit.name} n'a aucun deck.`)
                        return
                    }
                    first.pile.push(card)
                    ctx.print(`${card.name} sur la pioche de ${unit.name}.`)
                    ctx.refresh()
                }),
            remove: command("deck remove <unité> <carte> : retire une carte d'une pioche, sinon d'une défausse.",
                [UNIT, cardAmong((unit: Unit) => [...unit.decks.piles, ...unit.decks.discards])],
                (ctx, unit, card) => {
                    const { all } = unit.decks
                    const fromPile = all.some(deck => takeOut(deck.pile, card))
                    if(!fromPile) all.some(deck => takeOut(deck.discard, card))
                    ctx.print(`${card.name} retirée du deck de ${unit.name}.`)
                    ctx.refresh()
                }),
            shuffle: command("deck shuffle <unité> : rebat chaque pioche.", [UNIT], (ctx, unit) => {
                for(const deck of unit.decks.all) ctx.battle.rng.shuffle(deck.pile)
                ctx.print(`La pioche de ${unit.name} est rebattue.`)
            }),
            recycle: command("deck recycle <unité> : remet chaque défausse sous sa pioche.", [UNIT], (ctx, unit) => {
                unit.decks.recycle(ctx.battle.rng)
                ctx.print(`${unit.name} : pioche ${unit.decks.piles.length}, défausse vide.`)
                ctx.refresh()
            }),
            clear: command("deck clear <unité> : vide les pioches et les défausses.", [UNIT], (ctx, unit) => {
                for(const deck of unit.decks.all){
                    deck.pile.length = 0
                    deck.discard.length = 0
                }
                ctx.print(`Le deck de ${unit.name} est vide.`)
                ctx.refresh()
            }),
        }),
        battle: group("battle", "le combat en cours.", {
            info: command("battle info : le round, la phase, l'initiative.", [], ctx => {
                const { battle } = ctx
                ctx.print(`Round ${battle.round}, phase ${battle.phase}${battle.winner ? `, gagné par ${battle.winner.name}` : ""}.`)
                printNames(ctx, "Initiative", battle.initiative.filter(unit => unit.alive).map(unit => wordOf(unit.name)))
                printNames(ctx, "Dangers", battle.living.filter(unit => unit.zone).map(unit => wordOf(unit.name)))
            }),
            arena: command("battle arena : lance une arène vide, avec un mannequin qui revient à chaque round.", [],
                (ctx: MecardContext) => {
                    ctx.playBattle(arenaBattle(ctx.run))
                    ctx.print("Arène : un mannequin de 10 cœurs revient à la fin du round où il tombe.")
                }),
            duel: group("battle duel", "lance un duel : l'équipe contre une seule unité.", {
                monster: command("battle duel monster <monstre> : l'équipe contre ce monstre.", [MONSTER],
                    (ctx: MecardContext, monster) => duel(ctx, foeOf(monster, monster.name))),
                kit: command("battle duel kit <kit> : l'équipe contre un héros de ce kit.", [KIT],
                    (ctx: MecardContext, kit) => duel(ctx, heroOf(kit))),
                pet: command("battle duel pet <familier> : l'équipe contre ce familier.", [PET],
                    (ctx: MecardContext, pet) => duel(ctx, allyOf(pet, pet.name))),
            }),
            fight: command("battle fight <combat> : lance ce combat du jeu, avec l'équipe.", [FIGHT],
                (ctx: MecardContext, type) => {
                    ctx.playBattle(type.create(ctx.run, { layer: 0, across: 0.5 }).battle)
                    ctx.print(`Combat : ${type.name}.`)
                }),
            fog: group("battle fog", "le brouillard de guerre : les obstacles font de l'ombre.", {
                on: command("battle fog on : les piliers, murs et arbres cachent ce qui est derrière.", [],
                    (ctx: MecardContext) => {
                        ctx.battle.fog = true
                        ctx.print("Brouillard de guerre. La portée et l'angle de vue se règlent avec attr set.")
                        ctx.refresh()
                    }),
                off: command("battle fog off : les obstacles ne cachent plus rien.", [], (ctx: MecardContext) => {
                    ctx.battle.fog = false
                    ctx.print("Plus de brouillard de guerre.")
                    ctx.refresh()
                }),
            }),
            decor: command("battle decor <visuel> : change le décor de l'arène du combat.", [ARENA_LOOK],
                (ctx: MecardContext, key) => {
                    const { arena } = ctx.battle
                    if(!arena.shape){
                        ctx.print("Ce terrain n'a pas de décor : seules les arènes à forme en ont un.")
                        return
                    }
                    arena.look = visual(key)
                    ctx.print(`Décor : ${key}.`)
                    ctx.refresh()
                }),
            win: command("battle win : tue les ennemis qui décident de la victoire.", [], (ctx: MecardContext) => {
                endBy(ctx, unit => !isAlly(ctx, unit))
                ctx.print("Les ennemis sont tombés.")
            }),
            lose: command("battle lose : tue les alliés qui décident de la victoire.", [], (ctx: MecardContext) => {
                endBy(ctx, unit => isAlly(ctx, unit))
                ctx.print("Les alliés sont tombés.")
            }),
            save: command("battle save : copie le combat dans le presse-papier.", [], (ctx: MecardContext) => {
                saveToClipboard(ctx)
            }),
            load: command("battle load : charge le combat du presse-papier, en lançant le combat au besoin.", [],
                (ctx: MecardContext) => {
                    loadFromClipboard(ctx)
                }),
            create: command(
                "battle create <x> <y> [monstre|kit] [ally|enemy] [controlled|bot] : crée une unité (x et y de 0 à 100), un mannequin sans cible.",
                [PERCENT, PERCENT, optional(FIGHTER, null), optional(SIDE, null), optional(CONTROL, null)],
                (ctx, x, y, fighter, side, control) => {
                    createUnit(ctx, x, y, fighter, side ?? "enemy", control)
                }),
            edit: onUnit(
                "battle edit <unité> <damage|remove|kit|monster|pet|item|usable|heart|card|status|process> ... : modifie une unité.",
                [
                    "battle edit <unité> damage <cœurs> : blesse.",
                    "battle edit <unité> remove : retire l'unité du combat.",
                    "battle edit <unité> kit <kit> : la change en ce kit.",
                    "battle edit <unité> monster <monstre> : la change en ce monstre.",
                    "battle edit <unité> pet <familier> : la change en ce familier.",
                    "battle edit <unité> item <add|remove|clear|list> [objet] [nombre]",
                    "battle edit <unité> usable <add|remove|clear|list> [utilisable] [nombre]",
                    "battle edit <unité> heart <add|remove|clear|list> [cœur] [nombre]",
                    "battle edit <unité> card <add|remove|clear|list> [carte] [nombre] : la main.",
                    "battle edit <unité> status <add|remove|clear|list> [statut] [niveau]",
                    "battle edit <unité> process <list|clear>",
                ],
                unitEdits,
            ),
            reset: command("battle reset : refait le combat de ce lieu, avec de nouveaux monstres.", [], ctx => {
                ctx.newBattle()
                ctx.print(`Nouveau combat, ${floorText(ctx.run)}.`)
            }),
        }),
    }
}


//// The battle commands: ending it, saving it, creating and editing units ////

/** Fight the party against one foe, in an empty arena. */
function duel(ctx: MecardContext, foe: Hero): void {
    ctx.playBattle(duelBattle(ctx.run, foe))
    ctx.print(`Duel : l'équipe contre ${foe.name}.`)
}

/** Is the unit on the side of the heroes? Read by the name of the team: a battle loaded has its own teams. */
function isAlly(ctx: MecardContext, unit: Unit): boolean {
    return unit.team.name === ctx.run.heroesTeam.name
}

/** The team of a side in the battle: the one it holds under the name of the side, else the one of the run. */
function sideTeam(ctx: MecardContext, side: Side): Team {
    const team = teamOf(ctx.run, side)
    return ctx.battle.teams.find(each => each.name === team.name) ?? team
}

/** End the battle by killing the units that decide the victory and fit: an arena ends no more by itself. */
function endBy(ctx: MecardContext, fits: (unit: Unit) => boolean): void {
    ctx.battle.endless = false
    for(const unit of ctx.battle.living){
        if(unit.decisive && fits(unit)) unit.hearts.slay(null)
    }
    ctx.refresh()
}

/** Copy the battle into the clipboard, saying why when it cannot. */
function saveToClipboard(ctx: MecardContext): void {
    const { clipboard } = ctx
    if(!clipboard){
        ctx.print("Pas de presse-papier ici.")
        return
    }
    let text: string
    try {
        text = JSON.stringify(saveBattle(ctx.battle))
    } catch(error){
        const why = error instanceof Error ? error.message : String(error)
        ctx.print(`Le combat ne peut pas être copié (${why}). Attends la préparation du round ou la fin du combat.`)
        return
    }
    clipboard.write(text).then(
        () => ctx.print(`Combat copié dans le presse-papier (${text.length} caractères).`),
        (error: unknown) => ctx.print(`Le presse-papier a refusé la copie : ${String(error)}`),
    )
}

/** Fight the battle the clipboard holds, in place of the one fought, or from the map. */
function loadFromClipboard(ctx: MecardContext): void {
    const { clipboard } = ctx
    if(!clipboard){
        ctx.print("Pas de presse-papier ici.")
        return
    }
    clipboard.read().then(text => {
        let battle: Battle
        try {
            battle = loadBattle(JSON.parse(text) as BattleSave)
        } catch(error){
            const why = error instanceof Error ? error.message : String(error)
            ctx.print(`Le presse-papier ne tient pas un combat lisible (${why}). Copie-le avec battle save.`)
            return
        }
        ctx.playBattle(battle)
        ctx.print("Combat chargé.")
    }, (error: unknown) => ctx.print(`Le presse-papier a refusé la lecture : ${String(error)}`))
}

/** What a unit is created from: a kind of monster or a kit, by the word it is typed with. */
interface Fighter {
    readonly word: string
    readonly character: () => Hero
}

/** Every kind of monster then every kit, a kit whose name a monster has left out. */
function fighters(): Fighter[] {
    const monsters = ALL_MONSTERS.map(monster => ({
        word: wordOf(monster.name), character: () => foeOf(monster, monster.name),
    }))
    const taken = new Set(monsters.map(each => each.word.toLowerCase()))
    const kits = ALL_KITS.map(kit => ({ word: wordOf(kit.name), character: () => heroOf(kit) }))
    return [...monsters, ...kits.filter(each => !taken.has(each.word.toLowerCase()))]
}

const FIGHTER: Arg<MecardContext, Fighter> = named("le monstre ou le kit", fighters, each => each.word)
const SIDE: Arg<MecardContext, Side> = named("le camp", () => ["ally", "enemy"] as const, side => side)
const CONTROL: Arg<MecardContext, Controller> = {
    complete: () => ["controlled", "bot"],
    read: (_, word) => {
        const lower = word?.toLowerCase()
        if(lower === "controlled") return "player"
        if(lower === "bot") return "bot"
        return new Error("Le contrôle : controlled ou bot.")
    },
}

/** A place along a wall of the arena, from 0 to 100. */
const PERCENT: Arg<MecardContext, number> = {
    complete: () => [],
    read: (_, word) => {
        const value = Number(word)
        if(word === undefined || !Number.isInteger(value) || value < 0 || value > ARENA_SCALE){
            return new Error(`La position : un nombre entier de 0 à ${ARENA_SCALE}.`)
        }
        return value
    },
}

/** Bring a unit in: a dummy when no kind is told, an ally controlled by the players, a foe by a bot. */
function createUnit(
    ctx: MecardContext, x: number, y: number, fighter: Fighter|null, side: Side, control: Controller|null,
): void {
    const { battle } = ctx
    if(battle.phase === "execution" || battle.phase === "over"){
        ctx.print(`Pas de nouvelle unité pendant la phase ${battle.phase} : attends le round suivant.`)
        return
    }
    const character = fighter ? fighter.character() : dummy()
    const controller = control ?? (side === "ally" && fighter ? "player" : "bot")
    const unit = enterBattle(battle, character, sideTeam(ctx, side), arenaPoint(x, y), side, controller)
    ctx.print(`${unit.name} créé (${side === "ally" ? "allié" : "ennemi"}, ${controller === "player" ? "joueur" : "bot"}).`)
    ctx.refresh()
}

/** Make a unit another character: it leaves and the character enters in its place, team, side and controller kept. */
function become(ctx: MecardContext, unit: Unit, character: Hero): void {
    const { battle } = ctx
    if(battle.phase === "execution" || battle.phase === "over"){
        ctx.print(`Pas de transformation pendant la phase ${battle.phase} : attends le round suivant.`)
        return
    }
    const side: Side = isAlly(ctx, unit) ? "ally" : "enemy"
    const { team, position, controller } = unit
    battle.vanish(unit)
    const next = enterBattle(battle, character, team, position, side, controller)
    ctx.print(`${unit.name} devient ${next.name}.`)
    ctx.refresh()
}

/** A command typed after a unit, its other words read by what `edits` makes of that unit. */
function onUnit(
    usage: string, details: readonly string[], edits: (unit: Unit) => Command<MecardContext, unknown>,
): Command<MecardContext, { readonly edit: Command<MecardContext, unknown>, readonly parsed: unknown }> {
    return {
        usage, details,
        complete: (ctx, args) => {
            if(args.length <= 1) return UNIT.complete(ctx, [])
            const unit = UNIT.read(ctx, args[0], [])
            return unit instanceof Error ? [] : edits(unit).complete(ctx, args.slice(1))
        },
        parse: (ctx, args) => {
            const unit = UNIT.read(ctx, args[0], [])
            if(unit instanceof Error) return unit
            const edit = edits(unit)
            const parsed = edit.parse(ctx, args.slice(1))
            return parsed instanceof Error ? parsed : { edit, parsed }
        },
        execute: (ctx, { edit, parsed }) => edit.execute(ctx, parsed),
    }
}

/** How many of something a command acts on, one when it is not said. */
const COUNT = optional(whole<MecardContext>("le nombre", 1), 1)

/** Do something count times. */
function times(count: number, act: () => void): void {
    for(let i = 0; i < count; i++) act()
}

/** The edits of one unit: what `battle edit <unit>` runs. */
function unitEdits(unit: Unit): Command<MecardContext, unknown> {
    const itemsHeld = named<MecardContext, Item>("l'objet", () => unit.items, item => wordOf(item.name))
    const usablesHeld = named<MecardContext, Carried>("l'utilisable", () => unit.usables, each => wordOf(each.usable.name))
    const heartsHeld = named<MecardContext, HeartKind>("le cœur",
        () => [...new Set(unit.hearts.all.map(heart => heart.kind))], kind => wordOf(kind.name))
    const cardsHeld = named<MecardContext, Card>("la carte", () => [...new Set(unit.hand)], card => wordOf(card.name))
    const statusesHeld = named<MecardContext, StatusType>("le statut", () => [...unit.statuses.keys()],
        type => wordOf(type.name))
    const done = (ctx: MecardContext, text: string): void => {
        ctx.print(`${unit.name} : ${text}`)
        ctx.refresh()
    }
    return group(`battle edit ${wordOf(unit.name)}`, "modifie une unité.", {
        damage: command("damage <cœurs> : blesse.", [whole<MecardContext>("les cœurs", 1)], (ctx, halves) => {
            unit.hearts.damage(halves, DamageType.PHYSICAL, null)
            done(ctx, heartsText(unit))
        }),
        remove: command("remove : retire l'unité du combat.", [], (ctx: MecardContext) => {
            ctx.battle.vanish(unit)
            ctx.print(`${unit.name} est retiré du combat.`)
            ctx.refresh()
        }),
        kit: command("kit <kit> : devient ce kit.", [KIT], (ctx, kit) => become(ctx, unit, heroOf(kit))),
        monster: command("monster <monstre> : devient ce monstre.", [MONSTER],
            (ctx, monster) => become(ctx, unit, foeOf(monster, monster.name))),
        pet: command("pet <familier> : devient ce familier.", [PET],
            (ctx, pet) => become(ctx, unit, allyOf(pet, pet.name))),
        item: group("item", "les objets de l'unité.", {
            add: command("add <objet> [nombre] : équipe.", [ITEM, COUNT], (ctx, item, count) => {
                times(count, () => ctx.battle.equip(unit, item))
                done(ctx, `${count} × ${item.name} équipé.`)
            }),
            remove: command("remove <objet> [nombre] : déséquipe.", [itemsHeld, COUNT], (ctx, item, count) => {
                const before = unit.items.length
                times(count, () => ctx.battle.unequip(unit, item))
                done(ctx, `${before - unit.items.length} × ${item.name} retiré.`)
            }),
            clear: command("clear : déséquipe tout.", [], (ctx: MecardContext) => {
                for(const item of [...unit.items]) ctx.battle.unequip(unit, item)
                done(ctx, "plus d'objet.")
            }),
            list: command("list : liste les objets.", [], (ctx: MecardContext) => {
                printNames(ctx, unit.name, unit.items.map(item => item.name))
            }),
        }),
        usable: group("usable", "les utilisables de l'unité.", {
            add: command("add <utilisable> [nombre] : en donne.", [USABLE, COUNT], (ctx, usable, count) => {
                times(count, () => unit.usables.push(new Carried(usable)))
                done(ctx, `${count} × ${usable.name} donné.`)
            }),
            remove: command("remove <utilisable> [nombre] : en retire.", [usablesHeld, COUNT],
                (ctx, carried, count) => {
                    let removed = 0
                    times(count, () => {
                        const at = unit.usables.findIndex(each => each.usable === carried.usable)
                        if(at >= 0){
                            unit.usables.splice(at, 1)
                            removed++
                        }
                    })
                    done(ctx, `${removed} × ${carried.usable.name} retiré.`)
                }),
            clear: command("clear : retire tout.", [], (ctx: MecardContext) => {
                unit.usables.length = 0
                done(ctx, "plus d'utilisable.")
            }),
            list: command("list : liste les utilisables.", [], (ctx: MecardContext) => {
                printNames(ctx, unit.name, unit.usables.map(String))
            }),
        }),
        heart: group("heart", "les cœurs de l'unité.", {
            add: command("add <cœur> [nombre] : en donne, pleins.", [HEART, COUNT], (ctx, kind, count) => {
                times(count, () => unit.hearts.give(new Heart(kind)))
                done(ctx, heartList(unit.hearts.all))
            }),
            remove: command("remove <cœur> [nombre] : en retire, les pleins d'abord depuis la fin.",
                [heartsHeld, COUNT], (ctx, kind, count) => {
                    unit.hearts.remove(kind, count, null)
                    done(ctx, heartList(unit.hearts.all))
                }),
            clear: command("clear : retire tous les cœurs pleins.", [], (ctx: MecardContext) => {
                for(const kind of new Set(unit.hearts.all.map(heart => heart.kind))){
                    unit.hearts.remove(kind, unit.hearts.all.length, null)
                }
                done(ctx, heartList(unit.hearts.all))
            }),
            list: command("list : liste les cœurs.", [], (ctx: MecardContext) => {
                ctx.print(`${unit.name} : ${heartList(unit.hearts.all)}.`)
            }),
        }),
        card: group("card", "la main de l'unité.", {
            add: command("add <carte> [nombre] : met dans la main.", [CARD, COUNT], (ctx, card, count) => {
                times(count, () => unit.hand.push(card))
                done(ctx, `${count} × ${card.name} dans la main.`)
            }),
            remove: command("remove <carte> [nombre] : retire de la main.", [cardsHeld, COUNT],
                (ctx, card, count) => {
                    let removed = 0
                    times(count, () => {
                        if(takeOut(unit.hand, card)) removed++
                    })
                    ctx.handChanged(unit)
                    done(ctx, `${removed} × ${card.name} retirée.`)
                }),
            clear: command("clear : vide la main.", [], (ctx: MecardContext) => {
                unit.hand.length = 0
                ctx.handChanged(unit)
                done(ctx, "main vide.")
            }),
            list: command("list : liste la main.", [], (ctx: MecardContext) => {
                printNames(ctx, unit.name, countedNames(unit.hand))
            }),
        }),
        status: group("status", "les statuts de l'unité.", {
            add: command("add <statut> [niveau] : met un statut.",
                [STATUS, optional(whole<MecardContext>("le niveau", 1), null)], (ctx, maker, amount) => {
                    ctx.battle.applyStatus(unit, maker.type, amount ?? maker.fallback)
                    done(ctx, unit.statusOf(maker.type)?.toString() ?? "rien")
                }),
            remove: command("remove <statut> : retire un statut.", [statusesHeld], (ctx, type) => {
                ctx.battle.removeStatus(unit, type)
                done(ctx, `plus ${type.name}.`)
            }),
            clear: command("clear : retire tous les statuts.", [], (ctx: MecardContext) => {
                for(const type of [...unit.statuses.keys()]) ctx.battle.removeStatus(unit, type)
                done(ctx, "plus de statut.")
            }),
            list: command("list : liste les statuts.", [], (ctx: MecardContext) => {
                printNames(ctx, unit.name, [...unit.statuses.values()].map(String))
            }),
        }),
        process: group("process", "les processus de l'unité.", {
            list: command("list : liste les processus en cours.", [], (ctx: MecardContext) => {
                printNames(ctx, unit.name, unit.processes.map(String))
            }),
            clear: command("clear : met fin aux processus.", [], (ctx: MecardContext) => {
                ctx.battle.endProcesses(unit)
                done(ctx, "plus de processus.")
            }),
        }),
    })
}

/** The commands acting on the run, kept from one battle to the next: a change to a hero shows next battle. */
function runCommands(): Record<string, Command<MecardContext, unknown>> {
    const nextBattle = "(au prochain combat)"
    return {
        run: group("run", "la run : les héros, d'un combat à l'autre.", {
            info: command("run info : l'étage, la profondeur, l'or et l'équipe.", [], ctx => {
                ctx.print(`${floorText(ctx.run)}, profondeur ${ctx.run.travel.depth}, ${ctx.run.gold} or.`)
                for(const each of ctx.run.heroes){
                    const carried = [...each.items, ...each.usables].map(String).join(", ")
                    const bot = each.controller !== "player" ? " (bot)" : ""
                    ctx.print(`${wordOf(each.name)}${bot} : ${heartList(each.hearts)} · ${allCards(each).length} cartes${carried ? ` · ${carried}` : ""}`)
                }
            }),
            hero: command("run hero <héros> : décrit un héros, son deck, ses objets et ses utilisables.", [HERO],
                (ctx, hero) => {
                    ctx.print(`${hero.name}${hero.controller !== "player" ? " (bot)" : ""} : ${heartList(hero.hearts)}.`)
                    hero.decks.forEach((deck, index) => {
                        printNames(ctx, `${deckName(index, hero.decks.length)} (${deck.length})`, countedNames(deck))
                    })
                    printNames(ctx, "Objets", hero.items.map(item => item.name))
                    printNames(ctx, "Utilisables", hero.usables.map(String))
                }),
            addcard: command("run addcard <héros> <carte> : ajoute une carte au premier deck d'un héros.", [HERO, CARD],
                (ctx, hero, card) => {
                    firstDeck(hero).push(card)
                    ctx.print(`${card.name} dans le deck de ${hero.name} ${nextBattle}.`)
                    ctx.refresh()
                }),
            removecard: command("run removecard <héros> <carte> : retire une carte du deck d'un héros.",
                [HERO, cardAmong((hero: Hero) => allCards(hero))], (ctx, hero, card) => {
                    hero.decks.some(deck => takeOut(deck, card))
                    ctx.print(`${card.name} retirée du deck de ${hero.name} ${nextBattle}.`)
                    ctx.refresh()
                }),
            item: command("run item <héros> <objet> : donne un objet à un héros.", [HERO, ITEM], (ctx, hero, item) => {
                hero.items.push(item)
                ctx.print(`${item.name} pour ${hero.name} ${nextBattle}.`)
                ctx.refresh()
            }),
            unitem: command("run unitem <héros> <objet> : reprend un objet à un héros.",
                [HERO, named("l'objet", (_, [hero]) => hero ? (hero as Hero).items : [], item => wordOf(item.name))],
                (ctx, hero, item) => {
                    hero.items.splice(hero.items.lastIndexOf(item), 1)
                    ctx.print(`${item.name} repris à ${hero.name} ${nextBattle}.`)
                    ctx.refresh()
                }),
            heart: command("run heart <héros> <cœur> : donne un cœur plein à un héros.", [HERO, HEART],
                (ctx, hero, kind) => {
                    insertHeart(hero.hearts, new Heart(kind))
                    ctx.print(`${hero.name} : ${heartList(hero.hearts)} ${nextBattle}.`)
                    ctx.refresh()
                }),
            heal: command("run heal <héros> : remplit les cœurs rouges d'un héros.", [HERO], (ctx, hero) => {
                for(const heart of hero.hearts) if(heart.kind.base) heart.isEmpty = false
                ctx.print(`${hero.name} : ${heartList(hero.hearts)} ${nextBattle}.`)
                ctx.refresh()
            }),
            gold: command("run gold [or] : montre l'or, ou le change.", [optional(whole("l'or", 0), null)],
                (ctx, gold) => {
                    if(gold !== null) ctx.run.gold = gold
                    ctx.print(`${ctx.run.gold} or.`)
                    ctx.refresh()
                }),
            fuse: command("run fuse <héros> <carte> <carte> : colle deux cartes du deck d'un héros.",
                [HERO, HERO_CARD, HERO_CARD], (ctx, hero, first, second) => {
                    const fusion = forge(deckHolding(hero, [first, second]), [first, second])
                    ctx.print(`${fusion.name} dans le deck de ${hero.name} ${nextBattle}.`)
                    ctx.refresh()
                }),
            weave: command("run weave <héros> <ensemble|hasard> <carte> <carte> : lie deux cartes du deck d'un héros, comme le Tisserand.",
                [HERO, named("la façon", () => ["ensemble", "hasard"], word => word), HERO_CARD, HERO_CARD],
                (ctx, hero, mode, first, second) => {
                    const card = weave(deckHolding(hero, [first, second]), [first, second], mode === "ensemble" ? "merged" : "random")
                    ctx.print(`${card.name} dans le deck de ${hero.name} ${nextBattle}.`)
                    ctx.refresh()
                }),
            usable: command("run usable <héros> <utilisable> : donne un utilisable à un héros.",
                [HERO, USABLE], (ctx, hero, usable) => {
                    hero.usables.push(new Carried(usable))
                    ctx.print(`${usable.name} pour ${hero.name} ${nextBattle}.`)
                    ctx.refresh()
                }),
            unusable: command("run unusable <héros> <utilisable> : reprend un utilisable à un héros.",
                [HERO, named("l'utilisable", (_, [hero]) => hero ? (hero as Hero).usables : [], each => wordOf(each.usable.name))],
                (ctx, hero, carried) => {
                    hero.usables.splice(hero.usables.lastIndexOf(carried), 1)
                    ctx.print(`${carried.usable.name} repris à ${hero.name} ${nextBattle}.`)
                    ctx.refresh()
                }),
            hire: command("run hire <kit> : un héros de ce kit rejoint l'équipe, comme à la taverne.", [KIT],
                (ctx, kit) => {
                    ctx.print(`${ctx.run.hire(kit).name} rejoint l'équipe ${nextBattle}.`)
                    ctx.refresh()
                }),
            tame: command("run tame <monstre> : ce monstre rejoint l'équipe, joué par un bot, comme au dresseur.",
                [MONSTER], (ctx, monster) => {
                    ctx.print(`${ctx.run.tame(monster).name} rejoint l'équipe ${nextBattle}.`)
                    ctx.refresh()
                }),
            merge: command("run merge <héros> <héros> : greffe deux unités en une, comme le Docteur Fou.",
                [HERO, OTHER_HERO], (ctx, first, second) => {
                    ctx.print(`${ctx.run.merge(first, second).name} est né ${nextBattle}.`)
                    ctx.refresh()
                }),
            fire: command("run fire <héros> : renvoie une unité de l'équipe.", [HERO], (ctx, hero) => {
                if(ctx.run.heroes.length === 1) throw new Error("L'équipe garde au moins une unité.")
                ctx.run.fire(hero)
                ctx.print(`${hero.name} quitte l'équipe ${nextBattle}.`)
                ctx.refresh()
            }),
            bot: command("run bot <ia> : change l'IA de base qui joue les bots, dans ce combat dès le prochain round et dans tous les suivants (deck, random, smart1 à smart8, smart8_path, smart9_2, smart9_1_2, smart9_1_2_3, smart10, smart10_blind, smart10_position, smart10_future, smart10_smartfuture, smart10_safe, smart10_unsafe, smart).",
                [AI], (ctx, name) => {
                    const ai = aiNamed(name, new Rng(ctx.run.rng.state), 1)
                    if(ai instanceof LookaheadAi) ai.predicted.add(prediction => {
                        for(const line of predictionLines(prediction)) ctx.print(line)
                    })
                    ctx.run.bot = ai
                    ctx.battle.bot = ai
                    ctx.print(`Les bots sont joués par « ${name} », dans ce combat et les suivants.`)
                }),
            control: command("run control <héros> <joueur|bot> : qui joue une unité.", [HERO, CONTROLLER],
                (ctx, chosen, controller) => {
                    const { heroes } = ctx.run
                    heroes.splice(heroes.indexOf(chosen), 1, hero({ ...chosen, controller }))
                    const who = controller === "player" ? "les joueurs" : "un bot"
                    ctx.print(`${chosen.name} est joué par ${who} ${nextBattle}.`)
                    ctx.refresh()
                }),
            restart: command("run restart : recommence une run.", [], ctx => {
                ctx.restart()
                ctx.print("Nouvelle run.")
            }),
            rules: unitRuleCommands(),
        }),
    }
}

/** The commands giving the rules that change the units at the start of each battle, to try the game. */
function unitRuleCommands(): Command<MecardContext, unknown> {
    const give = (ctx: MecardContext, rules: readonly UnitRule[]): void => {
        for(const rule of rules){
            ctx.unitRules.set(rule)
            ctx.print(`Règle ajoutée : ${rule.label} (au prochain combat).`)
        }
    }
    return group("run rules", "les règles changeant, à chaque début de combat, les unités des bots sans IA smart.", {
        smart: command("run rules smart [ia] : leur donne une IA smart.", [optional(SMART_AI, null)],
            (ctx, name) => give(ctx, [smartRule(name ?? undefined)])),
        moves: command("run rules moves : leur donne Avancer et Tourner en cartes permanentes.", [],
            ctx => give(ctx, [MOVES_RULE])),
        shuffle: command("run rules shuffle : mélange leur deck, qui n'est plus gardé en ordre.", [],
            ctx => give(ctx, [SHUFFLE_RULE])),
        strip: command("run rules strip <avancer|chemin> : retire ces cartes de leur deck.", [STRIPPED],
            (ctx, stripped) => give(ctx, [stripped.rule])),
        all: command("run rules all [ia] : toutes les règles à la fois, avec smart8_path par défaut.",
            [optional(SMART_AI, null)], (ctx, name) => give(ctx, allRules(name ?? undefined))),
        list: command("run rules list : liste les règles actives.", [], ctx => {
            printNames(ctx, "Règles", ctx.unitRules.rules.map(rule => rule.label))
        }),
        clear: command("run rules clear : enlève toutes les règles.", [], ctx => {
            ctx.unitRules.clear()
            ctx.print("Plus de règles (au prochain combat).")
        }),
    })
}

/** The commands playing with others. */
function networkCommands(): Readonly<Record<string, Command<MecardContext, unknown>>> {
    return {
        host: command("host <spectate|coop|enemy> [fixed|random] : héberge la partie, et donne son code.",
            [HOST_MODE, optional(SEATING, FIXED_SEATING)], (ctx, mode, seating) => {
                ctx.hostGame(mode.seats, seating.policy(ctx.run))
                ctx.print("Ouverture de la partie...")
            }),
        connect: command("connect <code> <spectate|play> : rejoint une partie hébergée.",
            [ROOM_CODE, INTENT], (ctx, code, intent) => ctx.connect(code, intent.guest)),
        chat: group("chat", "le chat de groupe, sur une session à part de la partie.", {
            host: command("chat host [pseudo] [couleur] : ouvre un chat de groupe et donne son code.",
                [CHAT_NAME, CHAT_HUE], (ctx, name, hue) => ctx.openChat("host", null, authorOf(name, hue))),
            join: command("chat join <code> [pseudo] [couleur] : rejoint le chat de groupe d'un code.",
                [ROOM_CODE, CHAT_NAME, CHAT_HUE],
                (ctx, code, name, hue) => ctx.openChat("join", code, authorOf(name, hue))),
            leave: command("chat leave : quitte le chat de groupe.", [], ctx => ctx.leaveChat()),
        }),
    }
}

/** The floor of a run, as the console tells it. */
function floorText(run: Run): string {
    return `${run.travel.floor.type.name} niveau ${run.travel.floor.level}`
}

/** The commands of the journey, between the fights: the map of the floor, its places, the other floors. */
function travelCommands(): Record<string, Command<MecardContext, unknown>> {
    return {
        travel: group("travel", "le voyage : la carte de l'étage et ses lieux, entre les combats.", {
            info: command("travel info : où l'équipe se tient, et où elle peut aller.", [], ctx => {
                const { run } = ctx
                const here = run.travel.place
                    ? `couche ${run.travel.place.layer + 1}, ${infoOf(run.travel.place).name}`
                    : "avant la première couche"
                ctx.print(`${floorText(run)}, profondeur ${run.travel.depth}, ${here}.`)
                printNames(ctx, "Peut aller à", run.travel.next.map(placeWord))
            }),
            map: command("travel map : la carte de l'étage, couche après couche, où l'équipe peut aller.", [], ctx => {
                const { run } = ctx
                run.travel.journey.layers.forEach((layer, index) => {
                    const places = layer.map(place => {
                        const { name } = infoOf(place)
                        return place === run.travel.place ? `[${name}]` : run.travel.next.includes(place) ? `>${name}` : name
                    })
                    ctx.print(`Couche ${index + 1} : ${places.join(", ")}`)
                })
            }),
            goto: command("travel goto <lieu> : va à un lieu où l'équipe peut aller.", [NEXT_PLACE], (ctx, place) => {
                ctx.print(`L'équipe va à ${infoOf(place).name}.`)
                ctx.go(place)
            }),
            places: command("travel places : liste les sortes de lieux.", [], ctx => {
                for(const type of allPlaceTypes()){
                    ctx.print(`${typeWord(type)} : ${plainText(type.description)}`)
                }
            }),
            visit: command("travel visit <halte> : visite une halte sur place, sans avancer sur la carte.",
                [VISIT], (ctx, type) => {
                    ctx.print(`L'équipe visite ${type.name}.`)
                    ctx.visit(type)
                }),
            put: command("travel put <halte> <couche> : pose une halte sur la carte, dans la couche, reliée à celles d'avant et d'après.",
                [named("la halte", lootHalts, typeWord), whole("la couche", 1)],
                (ctx, type, layer) => {
                    ctx.run.travel.layHalt(type, layer - 1)
                    ctx.print(`${type.name} posé en couche ${layer}.`)
                    ctx.showMap()
                }),
            jump: command("travel jump <couche> <rang> : pose l'équipe sur un lieu de la carte, sans y entrer.",
                [whole("la couche", 1), whole("le rang", 1)], (ctx, layer, rank) => {
                    const { run } = ctx
                    const places = run.travel.journey.layers.at(layer - 1)
                    if(!places || layer > run.travel.journey.layers.length){
                        throw new Error(`La carte a ${run.travel.journey.layers.length} couches.`)
                    }
                    const place = places.at(rank - 1)
                    if(!place || rank > places.length) throw new Error(`La couche ${layer} a ${places.length} lieux.`)
                    run.travel.jump(place)
                    ctx.print(`L'équipe se tient sur ${infoOf(place).name}, couche ${layer}.`)
                    ctx.showMap()
                }),
            show: command("travel show : revient à la carte, le combat ou la visite en cours abandonnés.", [], ctx => {
                ctx.showMap()
            }),
            floor: command("travel floor <étage> [niveau] : entre dans un étage, au niveau suivant par défaut.",
                [FLOOR, optional(whole("le niveau", 1), null)], (ctx, type, level) => {
                    ctx.run.travel.enterFloor(type.create(level ?? ctx.run.travel.floor.level + 1))
                    ctx.print(`${floorText(ctx.run)}.`)
                    ctx.showMap()
                }),
            reroll: command("travel reroll : refait la carte de l'étage, l'équipe avant sa première couche.", [], ctx => {
                ctx.run.travel.redrawMap()
                ctx.print(`Nouvelle carte : ${floorText(ctx.run)}.`)
                ctx.showMap()
            }),
            ambient: command(
                "travel ambient [effet] [nombre] : lance les effets d'ambiance sur ce qui est affiché, tous par défaut.",
                [optional(EFFECT, null), optional(whole("le nombre", 1), 1)],
                (ctx, effect, count) => {
                    const asked = effect ? Array<AmbientEffect>(count).fill(effect) : AMBIENT_EFFECTS
                    for(const { effect: each, status } of ctx.ambient(asked)){
                        ctx.print(`${each.id} : ${AMBIENT_STATUS_TEXT[status]}.`)
                    }
                },
            ),
        }),
    }
}

/** Give a console the commands of the game. */
/** How long a transition tried takes when no duration is typed, in milliseconds. */
const DEFAULT_TRANSITION = 1500

/** A percentage of a total, for the census of the fights. */
function percent(part: number, total: number): string {
    return `${(total === 0 ? 0 : part * 100 / total).toFixed(1)} %`
}

/**
 * Start new runs as the game does, each from a seed of its own so the run played is left as it is, the games
 * of its history lent to them as the game lends them, and count the fights of the aggressions and of the
 * ambushes laid on their map, by type, the ghosts shown apart.
 *
 * @param from - The floor a new run goes into, none for the first map of a new run.
 */
function fightCensus(run: Run, count: number, from: FloorType|null): string[] {
    // DRAW //
    const categories = [AGGRESSION, AMBUSH]
    const found = new Map<string, Map<string, { name: string, ghost: boolean, count: number }>>()
    const withGhost = new Map<string, number>()
    for(const category of categories) found.set(category.id, new Map())
    let drawn: Run = run
    for(let index = 0; index < count; index++){
        drawn = new Run(index + 1, undefined, undefined, run.ghosts)
        if(from) drawn.travel.enterFloor(from.create(drawn.travel.floor.level + 1))
        const ghostsHere = new Set<string>()
        for(const { fight } of drawn.travel.journey.places){
            const kinds = fight && found.get(fight.category.id)
            if(!fight || !kinds) continue
            const kind = kinds.get(fight.id) ?? { name: fight.name, ghost: isGhostFight(fight), count: 0 }
            kind.count++
            kinds.set(fight.id, kind)
            if(kind.ghost) ghostsHere.add(fight.category.id)
        }
        for(const id of ghostsHere) withGhost.set(id, (withGhost.get(id) ?? 0) + 1)
    }

    // PRINT //
    const where = from ? `de l'étage ${from.name}` : "du début de partie"
    const lines = [
        `${count} partie(s) neuve(s), carte ${where}, profondeur ${drawn.travel.depth} : ${run.ghosts.length} partie(s) `
            + `dans l'historique, ${ghostsFor(run.ghosts, drawn.travel.depth).length} à portée de la profondeur `
            + `${drawn.travel.depth} (au plus ${GHOST_REACH} lieux au-delà).`,
    ]
    for(const category of categories){
        const kinds = [...found.get(category.id)!.values()].sort((a, b) => b.count - a.count)
        const total = kinds.reduce((sum, kind) => sum + kind.count, 0)
        const ghosts = kinds.filter(kind => kind.ghost).reduce((sum, kind) => sum + kind.count, 0)
        lines.push(`${category.id} : ${total} combat(s)`)
        for(const kind of kinds){
            lines.push(`  ${kind.ghost ? "[FANTÔME] " : ""}${kind.name} : ${kind.count} (${percent(kind.count, total)})`)
        }
        lines.push(
            `  fantômes : ${ghosts} (${percent(ghosts, total)}), cartes avec au moins un fantôme : `
                + `${withGhost.get(category.id) ?? 0}/${count}`,
        )
    }
    return lines
}

/** The ways a transition is played, as typed. */
const TRANSITION_WAYS = ["endroit", "envers"] as const

/** The commands of the tools of the game, outside the run: `pnj`, `bras`, `catalogue`, `debug`. */
function toolCommands(): Record<string, Command<MecardContext, unknown>> {
    return {
        noreload: command("noreload : désactive le hot reload de vite.", [], _ => {
            try {
                if((import.meta as any).hot) {
                    (import.meta as any).hot.on("vite:beforeFullReload", () => {
                        throw "(skipping full reload)"
                    })
                }
            } catch(_){}
        }),
        pnj: command("pnj : ouvre le banc d'essai des PNJ, leurs animations, chapeaux et vêtements.", [], ctx => {
            ctx.showPnj()
        }),
        bras: command("bras : ouvre le banc d'essai du bras des haltes, qui pointe vers la souris.", [], ctx => {
            ctx.showArm()
        }),
        convertir: command(
            "convertir : ouvre le banc des conversions : ce qu'un monstre, un familier, un aventurier, "
                + "un booster ou une carte devient en un autre type.",
            [],
            ctx => ctx.showConverter(),
        ),
        catalogue: group("catalogue", "le catalogue des cartes, cœurs, monstres et autres.", {
            show: command("catalogue show : ouvre le catalogue de ce que le joueur a découvert.", [], ctx => {
                ctx.showLibrary(true)
            }),
            all: command("catalogue all : ouvre le catalogue complet du jeu.", [], ctx => {
                ctx.showLibrary(false)
            }),
            clear: command("catalogue clear : efface tout ce que le joueur a découvert.", [], ctx => {
                ctx.print(`${ctx.clearCatalog()} entrées oubliées.`)
            }),
        }),
        debug: group("debug", "les bancs d'essai des visuels.", {
            parallax: command(
                "debug parallax <id> : ouvre le banc d'essai d'une parallaxe, parallax/<id>.ora sinon les png de parallax/<id>/.",
                [named("la parallaxe", () => shippedParallaxes(), id => id)],
                (ctx, id) => ctx.showParallax(visual(id)),
            ),
            sprites: command(
                "debug sprites [unité] : ouvre le banc d'essai des sprites des unités : chaque sprite avec chaque hitbox,"
                    + " dans chaque mode de dessin, et copie le JSON à poser à côté de l'image.",
                [optional(named("l'unité", () => shippedPictures("units"), key => key.replace("units/", "")), null)],
                (ctx, key) => ctx.showSprites(key === null ? null : visual(key)),
            ),
            anim: command(
                "debug anim [coup] : ouvre le banc d'essai des animations de coup : le coup frappé en boucle d'une unité"
                    + " sur une autre, avec la forme de zone, la portée et la distance au choix.",
                [optional(named("le coup", () => shippedPictures("fx").map(key => key.replace("fx/", "")), key => key), null)],
                (ctx, key) => ctx.showAnim(key === null ? null : visual(key)),
            ),
            ghost: command(
                "debug ghost : résout un combat de fantômes de l'historique, sans le lancer, et liste ses unités.",
                [],
                (ctx: MecardContext) => {
                    // CHECK //
                    if(!ctx.playing){
                        ctx.print(NOT_PLAYING)
                        return
                    }
                    const { run } = ctx
                    const { depth } = run.travel
                    if(!GHOST_FIGHT.available?.({ ghosts: run.ghosts, depth })){
                        const reachable = ghostsFor(run.ghosts, depth).length
                        ctx.print(
                            `Pas de combat de fantômes : ${run.ghosts.length} partie(s) dans l'historique, `
                                + `${reachable} à portée (au plus ${GHOST_REACH} lieux au-delà de la profondeur ${depth}).`,
                        )
                        return
                    }

                    // RESOLVE //
                    const fight = GHOST_FIGHT.create(run, { layer: 0, across: 0.5 })

                    // PRINT //
                    ctx.print("Combat de fantômes résolu :")
                    for(const unit of fight.battle.living) ctx.print(`  ${unitLine(unit)}`)
                },
            ),
            fights: command(
                "debug fights [nombre] [étage] : lance des parties neuves, comme le jeu, et compte, par type, les"
                    + " agressions et les embuscades posées sur leur première carte, ou sur celle de l'étage où elles"
                    + " entrent si un étage est donné, les fantômes mis en évidence. La partie n'est pas touchée.",
                [optional(whole("le nombre de parties", 1), 200), optional(FLOOR, null)],
                (ctx: MecardContext, count, type) => {
                    if(!ctx.playing){
                        ctx.print(NOT_PLAYING)
                        return
                    }
                    for(const line of fightCensus(ctx.run, count, type)) ctx.print(line)
                },
            ),
            transition: command(
                "debug transition <nom> [ms] [endroit|envers] : joue une transition des lieux par-dessus l'écran, en"
                    + ` ${DEFAULT_TRANSITION} ms par défaut, et dit quand elle passe son milieu et sa fin.`,
                [
                    named("la transition", () => [...placeTransitions().keys()], name => name),
                    optional(whole("la durée en millisecondes", 1), DEFAULT_TRANSITION),
                    optional(named("le sens", () => TRANSITION_WAYS, way => way), "endroit"),
                ],
                (ctx, name, duration, way) => {
                    const transition = placeTransitions().get(name)
                    if(transition) ctx.playTransition(transition, duration / 1000, way === "envers")
                },
            ),
        }),
    }
}

export function registerCommands(console: Console<MecardContext>): void {
    console.register("help", command("help [commande] : liste les commandes, ou détaille l'une d'elles.",
        [optional(named("la commande", () => [...console.commands.keys()], name => name), null)], (ctx, name) => {
            if(!name){
                for(const each of console.commands.values()) ctx.print(each.usage)
                return
            }
            const chosen = console.commands.get(name)
            ctx.print(chosen?.usage ?? name)
            for(const line of chosen?.details ?? []) ctx.print(`  ${line}`)
        }))
    console.register("clear", command("clear : vide la console.", [], () => console.clear()))
    console.register("copy", command("copy : copie le contenu de la console dans le presse-papier.", [], ctx => {
        const { clipboard } = ctx
        if(!clipboard){
            ctx.print("Pas de presse-papier ici.")
            return
        }
        // The line "copy" just typed is left out: it is not what was wanted.
        const text = console.lines.slice(0, -1).map(line => line.text).join("\n")
        clipboard.write(text).then(
            () => ctx.print(`Console copiée dans le presse-papier (${text.length} caractères).`),
            (error: unknown) => ctx.print(`Le presse-papier a refusé la copie : ${String(error)}`),
        )
    }))
    const all = {
        ...catalogCommands(), ...battleCommands(), ...runCommands(), ...travelCommands(), ...toolCommands(),
        ...networkCommands(),
    }
    // Those acting on the run or the battle: at the main menu, they would act on what is not played.
    const played = new Set(["battle", "run", "travel"])
    for(const [name, each] of Object.entries(all)) console.register(name, played.has(name) ? whilePlayingCommand(each) : each)
}
