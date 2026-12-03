import { Rng } from "../base/Rng"
import { rgba } from "../base/Rgba"
import { Vector2 } from "../base/Vector2"
import { loadedVisual, savedVisual } from "../base/Visual"
import type { VisualData } from "../base/Visual"
import type { Rgba } from "../base/Rgba"
import { ArenaShape } from "../arena/ArenaShape"
import type { SavedShape } from "../arena/ArenaShape"
import { Arena } from "../battle/Arena"
import { Battle } from "../battle/Battle"
import { Team } from "../battle/Team"
import type { Area } from "../battle/Area"
import type { BattleState, UnitState } from "../battle/BattleState"
import type { Controller, StatBases } from "../battle/Unit"
import { UNIT_HITBOX } from "../battle/Unit"
import type { SavedHitbox } from "../battle/hitbox/Hitbox"
import { loadedHitbox } from "../battle/hitbox/loadedHitbox"
import { LOST_POSITION } from "../battle/sight/sight"
import { CardChain } from "../card/CardChain"
import { handIndexOf } from "../card/Card"
import type { Card } from "../card/Card"
import { SECRET_CARD } from "../card/subs/SecretCard"
import { Heart } from "../heart/Heart"
import { Carried } from "../usable/Usable"
import type { Status } from "../status/Status"

import { CARD_CODECS, HEART_NAMES, ITEM_NAMES, USABLE_NAMES } from "./catalogNames"
import { STATUS_CODECS } from "./statusCodecs"

/** The version of the shape of a save, raised whenever it changes, so an old save is refused clearly. */
export const BATTLE_SAVE_VERSION = 17

/** A point or a direction, as `[x, y]`. */
type SavedVector = readonly [number, number]

/** A color, as `[r, g, b, a]`. */
type SavedColor = readonly [number, number, number, number]

/**
 * Who plans a unit, as a save writes it: a player or a bot. An AI of its own is not written down: its unit
 * loads as a bot, played as the battle says.
 */
export type SavedController = "player"|"bot"

/** A controller, as a save writes it. */
export function savedController(controller: Controller): SavedController {
    return controller === "player" ? "player" : "bot"
}

/** A card, as {@link CARD_CODECS} writes it: by its name in the catalog, or by its kind and its cards. */
export type SavedCard = string

export interface SavedTeam {
    readonly name: string
    readonly color: SavedColor|null
}

/** The two piles of a deck. */
export interface SavedDeck {
    readonly pile: readonly SavedCard[]
    readonly discard: readonly SavedCard[]
}

export interface SavedUnit {
    readonly name: string

    /** How it looks, none for one with no picture. */
    readonly sprite: VisualData|string|null

    /** Its team, by its index in {@link BattleSave.teams}. */
    readonly team: number

    readonly controller: SavedController
    readonly position: SavedVector
    readonly direction: SavedVector

    /** Each heart, by the name of its kind, and whether it is empty. */
    readonly hearts: readonly (readonly [string, boolean])[]

    /** The cards of its hand. */
    readonly hand: readonly SavedCard[]

    /** The draw pile (the next one last) and the discard of each of its decks. */
    readonly decks: readonly SavedDeck[]

    /** The deck it draws from next, by its place among them. */
    readonly cursor: number

    /** The cards it plays as often as it wishes. */
    readonly unlimited: readonly SavedCard[]

    /** The cards out of its decks, each with the deck it goes back to. */
    readonly homes: readonly (readonly [SavedCard, number])[]

    readonly items: readonly string[]

    /** What it carries to use, each by name, with the charges it has left. */
    readonly usables: readonly (readonly [string, number])[]

    /** Each status, by its kind as {@link STATUS_CODECS} writes it, and its level. */
    readonly statuses: readonly (readonly [string, number])[]

    /** The base of each stat, but an infinite one, which JSON cannot write: it is that of a new unit. */
    readonly bases: Partial<StatBases>

    /** Does it count for its team? */
    readonly decisive: boolean

    /** The ground it covers, for a body lying on it, none for one standing. */
    readonly zone: SavedArea|null

    /** The shape of its body at size 1. */
    readonly hitbox: SavedHitbox
}

/** A zone of the arena, written down: its points as pairs, in turn. */
export type SavedArea = readonly SavedVector[]

/**
 * A battle at a rest, written down as JSON: what {@link BattleState} holds, every card, item, heart and
 * status by its name in the catalog, every unit by its index.
 */
export interface BattleSave {
    readonly version: number
    readonly arena: {
        readonly width: number
        readonly height: number

        /** Its shape, none for a plain rectangle. */
        readonly shape?: SavedShape

        /** How it looks, none when it is drawn from its shape. */
        readonly look?: VisualData|null
    }
    readonly rng: number
    readonly round: number
    readonly phase: "draw"|"preparation"|"over"

    /** The team left standing, by its index, none during the battle and for a draw. */
    readonly winner: number|null

    /** Do the opaque bodies hide what stands behind them? */
    readonly fog: boolean

    readonly teams: readonly SavedTeam[]
    readonly units: readonly SavedUnit[]
    readonly initiative: readonly number[]

    /** The chain each unit committed this round, by the index of the unit, its cards in order. */
    readonly plans: readonly { readonly unit: number, readonly cards: readonly SavedCard[] }[]

    /** The cards that left the hand of each unit for its chain, by the index of the unit. */
    readonly played: readonly { readonly unit: number, readonly cards: readonly SavedCard[] }[]

    /**
     * What each unit chose to use at the start of the execution, by the index of the unit, each by its
     * place in the belt of the unit.
     */
    readonly activated: readonly { readonly unit: number, readonly usables: readonly number[] }[]

    /** Who summoned each summoned body, by the index of the body, then of its owner. */
    readonly owners: readonly (readonly [number, number])[]

}

/** How a battle is written down. */
export interface SaveOptions {
    /**
     * Are the cards of the draw piles written as the secret card, for a viewer who must not see what anyone
     * draws next? Nothing draws during an execution, so a viewer still plays the round the same.
     */
    readonly secret?: boolean
}

/** What a viewer knows of a pile of cards: all of it, its cards without their order, or nothing. */
export type PileView = "show"|"shuffle"|"secret"

/** What a viewer knows of a hand: all of it, or nothing. */
export type HandView = "show"|"secret"

/** What {@link secretizeSave} hides from a viewer, each field optional. */
export interface SecretOptions {
    /** The draw piles of the viewer and its team, "shuffle" by default: the cards are known, not their order. */
    readonly allyDeck?: PileView

    /** The draw piles of the other teams, "secret" by default. */
    readonly otherDeck?: PileView

    /**
     * The hands of the viewer and its team, "show" by default. A hand hidden hides the chain the unit
     * committed from it too, and where its cards go back.
     */
    readonly allyHand?: HandView

    /** The hands of the other teams, "show" by default. */
    readonly otherHand?: HandView

    /** Is the state of the random numbers hidden, so the draws to come stay unknown? True by default. */
    readonly rng?: boolean

    /** The seed of the shuffles and of the random numbers that replace the real ones, to make them repeatable. */
    readonly seed?: number

    /**
     * The units the viewer does not see, by their index: sent far out of the arena, at
     * {@link LOST_POSITION}, with no chain nor usable chosen, the rest of them as the other options say.
     * Those of its team are left as they are. {@link Battle.secretize} tells those its team does not see;
     * none for {@link secretizeSave} alone, which cannot tell.
     */
    readonly unseen?: readonly number[]

    /** Units, by their index, whose hand alone is hidden: what they committed stays as it is. */
    readonly closedHands?: readonly number[]

    /** Units, by their index, whose committed chain is taken back into their hand, as if not chosen yet. */
    readonly withdrawn?: readonly number[]
}

/**
 * A save as a viewer may know it: what it must not see replaced by the secret card, the piles it must not
 * see in order shuffled, the random numbers replaced by others. The save given is left as it is.
 *
 * @param viewer The unit that looks, by its index: its team is the "ally".
 */
export function secretizeSave(save: BattleSave, viewer: number, options: SecretOptions = {}): BattleSave {
    const {
        allyDeck = "shuffle", otherDeck = "secret", allyHand = "show", otherHand = "show", rng: hideRng = true,
    } = options
    const team = save.units[viewer].team
    const hidden = new Rng(options.seed ?? Math.floor(Math.random() * 2 ** 32))
    const secret = savedCard(SECRET_CARD)
    const pileOf = (cards: readonly SavedCard[], view: PileView): readonly SavedCard[] => {
        if(view === "secret") return cards.map(() => secret)
        if(view === "show") return cards
        const shuffled = [...cards]
        hidden.shuffle(shuffled)
        return shuffled
    }
    const secretHand = (index: number) => {
        const unit = save.units[index]
        return (unit.team === team ? allyHand : otherHand) === "secret"
    }
    const secretCards = (cards: readonly SavedCard[]) => cards.map(() => secret)
    const hiddenOf = (cards: readonly { readonly unit: number, readonly cards: readonly SavedCard[] }[]) => {
        return cards.map(each => secretHand(each.unit) ? { unit: each.unit, cards: secretCards(each.cards) } : each)
    }
    const lost = new Set((options.unseen ?? []).filter(index => save.units[index].team !== team))
    const closed = new Set(options.closedHands)
    const withdrawn = new Set(options.withdrawn)
    const units = save.units.map((unit, index) => {
        const view = unit.team === team ? allyDeck : otherDeck
        const decks = unit.decks.map(deck => ({ pile: pileOf(deck.pile, view), discard: deck.discard }))
        const placed = lost.has(index) ? sentAway(unit) : unit
        const back = withdrawn.has(index) ? save.played.find(each => each.unit === index)?.cards ?? [] : []
        const hand = [...unit.hand, ...back]
        if(!secretHand(index) && !closed.has(index)) return { ...placed, decks, hand }
        return {
            ...placed, decks, hand: secretCards(hand),
            homes: unit.homes.map(([, deck]) => [secret, deck] as const),
        }
    })
    return {
        ...save, units,
        rng: hideRng ? hidden.int(2 ** 32) : save.rng,
        plans: hiddenOf(save.plans).filter(each => !lost.has(each.unit) && !withdrawn.has(each.unit)),
        played: hiddenOf(save.played).filter(each => !withdrawn.has(each.unit)),
        activated: save.activated.filter(each => !lost.has(each.unit)),
    }
}

/** A unit nobody knows the place of: far out of the arena, facing down, the ground it covers gone with it. */
function sentAway(unit: SavedUnit): SavedUnit {
    const byX = LOST_POSITION.x - unit.position[0]
    const byY = LOST_POSITION.y - unit.position[1]
    return {
        ...unit, position: [LOST_POSITION.x, LOST_POSITION.y], direction: [Vector2.DOWN.x, Vector2.DOWN.y],
        zone: unit.zone?.map(([x, y]): SavedVector => [x + byX, y + byY]) ?? null,
    }
}

/**
 * A battle written down, to load again with {@link loadBattle}.
 *
 * @throws {@link Error} During an execution, which cannot be written down.
 */
export function saveBattle(battle: Battle, options: SaveOptions = {}): BattleSave {
    const state = battle.state()
    const teams = [...new Set(state.units.map(unit => unit.spec.team))]
    const pile = (cards: readonly Card[]) => {
        return cards.map(card => options.secret ? savedCard(SECRET_CARD) : savedCard(card))
    }
    return {
        version: BATTLE_SAVE_VERSION,
        arena: {
            width: state.arena.width, height: state.arena.height,
            ...state.arena.shape ? { shape: state.arena.shape.save() } : {},
            ...state.arena.look ? { look: savedVisual(state.arena.look) } : {},
        },
        rng: state.rng, round: state.round, phase: state.phase,
        winner: state.winner ? teams.indexOf(state.winner) : null,
        fog: state.fog,
        teams: teams.map(team => ({ name: team.name, color: team.color ? colorOf(team.color) : null })),
        units: state.units.map(unit => savedUnit(unit, teams.indexOf(unit.spec.team), pile)),
        initiative: [...state.initiative],
        plans: [...state.plans].map(([unit, chain]) => ({ unit, cards: chain.cards.map(savedCard) })),
        played: [...state.played].map(([unit, cards]) => ({ unit, cards: cards.map(savedCard) })),
        activated: [...state.activated].map(([unit, used]) => {
            const belt = state.units[unit].spec.usables ?? []
            return { unit, usables: used.map(each => belt.indexOf(each)) }
        }),
        owners: [...state.owners],
    }
}

/**
 * The battle a save writes down, playing as the one it was taken from.
 *
 * @throws {@link Error} When the save is of another version, or names something the catalog does not have.
 */
export function loadBattle(save: BattleSave): Battle {
    return Battle.restore(battleStateOf(save))
}

/**
 * What a save writes down, as a battle reads it.
 *
 * @throws {@link Error} When the save is of another version, or names something the catalog does not have.
 */
export function battleStateOf(save: BattleSave): BattleState {
    if(save.version !== BATTLE_SAVE_VERSION){
        throw new Error(`A battle save of version ${save.version} cannot be loaded by version ${BATTLE_SAVE_VERSION}.`)
    }
    const teams = save.teams.map(team => new Team(team.name, team.color ? rgba(...team.color) : null))
    const card = cardLoader()
    const units = save.units.map(unit => loadedUnit(unit, teams, card))
    return {
        arena: save.arena.shape
            ? Arena.shaped(ArenaShape.load(save.arena.shape), loadedVisual(save.arena.look))
            : new Arena(save.arena.width, save.arena.height, null, loadedVisual(save.arena.look)),
        rng: save.rng, round: save.round, phase: save.phase,
        winner: save.winner === null ? null : teams[save.winner],
        fog: save.fog,
        units,
        initiative: save.initiative,
        plans: new Map(save.plans.map(({ unit, cards }) => [unit, new CardChain(cards.map(card))])),
        played: new Map(save.played.map(({ unit, cards }) => [unit, cards.map(card)])),
        activated: new Map(save.activated.map(({ unit, usables }) => {
            const belt = units[unit].spec.usables ?? []
            return [unit, usables.map(index => belt[index])]
        })),
        owners: new Map(save.owners),
    }
}


function colorOf({ r, g, b, a }: Rgba): SavedColor {
    return [r, g, b, a]
}

/** A zone of the arena, written down. */
function savedArea(area: Area): SavedArea {
    return area.map((point): SavedVector => [point.x, point.y])
}

/** A zone of the arena, read back. */
function loadedArea(saved: SavedArea): Area {
    return saved.map(([x, y]) => new Vector2(x, y))
}

/** What each card was written as. A card never changes, so it is written once, and forgotten with it. */
const WRITTEN_CARDS = new WeakMap<Card, SavedCard>()

/** @throws {@link Error} For a card neither of the catalog nor holding cards. */
export function savedCard(card: Card): SavedCard {
    let written = WRITTEN_CARDS.get(card)
    if(written === undefined){
        written = CARD_CODECS.save(card)
        WRITTEN_CARDS.set(card, written)
    }
    return written
}

/**
 * The cards of a hand that cards written down stand for, each card of the hand taken once. They are looked
 * for rather than loaded: a card holding cards loaded anew is another card than the one in the hand.
 *
 * A card the hand does not hold is looked for among the cards played unlimited, which any number of the cards
 * written down may stand for.
 *
 * @throws {@link Error} For a card neither the hand holds nor is played unlimited.
 */
export function cardsInHand(
    hand: readonly Card[], saved: readonly SavedCard[], unlimited: readonly Card[] = [],
): Card[] {
    const left = [...hand]
    const texts = left.map(card => savedCard(card))
    return saved.map(each => {
        const index = texts.indexOf(each)
        if(index < 0){
            const free = unlimited.find(card => savedCard(card) === each)
            if(free) return free
            // A variant of a card the hand holds stands for it: the card of the hand is taken, the variant kept.
            const variant = CARD_CODECS.load(each)
            const standing = handIndexOf(left, variant)
            if(standing < 0) throw new Error(`The hand holds no ${each}.`)
            texts.splice(standing, 1)
            left.splice(standing, 1)
            return variant
        }
        texts.splice(index, 1)
        return left.splice(index, 1)[0]
    })
}

/**
 * What loads the cards of one save: a name from the catalog, a card holding cards made again from them.
 * The cards made of the same cards are made once, so the copies of one in the save are one card again, as
 * they were in the battle saved.
 */
export function cardLoader(): (saved: SavedCard) => Card {
    const made = new Map<SavedCard, Card>()
    return saved => {
        const known = made.get(saved)
        if(known) return known
        const card = CARD_CODECS.load(saved)
        made.set(saved, card)
        return card
    }
}

/**
 * The decks the cards in hand go back to, the same cards side by side. Two cards made of the same cards load
 * as one, so without that order a save would change on being loaded. The cards of a kind keep their order,
 * the last of them going back first.
 */
function savedHomes(homes: UnitState["homes"]): (readonly [SavedCard, number])[] {
    const kinds = new Map<string, (readonly [SavedCard, number])[]>()
    for(const [card, deck] of homes){
        const saved = savedCard(card)
        const kind = kinds.get(saved) ?? []
        kind.push([saved, deck])
        kinds.set(saved, kind)
    }
    return [...kinds.values()].flat()
}

function savedUnit(unit: UnitState, team: number, pile: (cards: readonly Card[]) => SavedCard[]): SavedUnit {
    const { spec } = unit
    return {
        name: spec.name, sprite: savedVisual(spec.sprite), team, controller: savedController(spec.controller),
        position: [spec.position.x, spec.position.y], direction: [spec.direction.x, spec.direction.y],
        hearts: spec.hearts.map(heart => [heart.kind.name, heart.isEmpty]),
        hand: unit.hand.map(savedCard), unlimited: (spec.unlimited ?? []).map(savedCard),
        decks: unit.decks.map(deck => ({ pile: pile(deck.pile), discard: deck.discard.map(savedCard) })),
        cursor: unit.cursor, homes: savedHomes(unit.homes),
        items: (spec.items ?? []).map(item => item.name),
        usables: (spec.usables ?? []).map(each => [each.usable.name, each.charges]),
        statuses: unit.statuses.map(status => [STATUS_CODECS.save(status.type), status.level]),
        bases: Object.fromEntries(Object.entries(unit.bases).filter(([, base]) => base !== Infinity)),
        decisive: spec.decisive ?? true,
        zone: spec.zone ? savedArea(spec.zone) : null,
        hitbox: (spec.hitbox ?? UNIT_HITBOX).save(),
    }
}

/** The status a kind and a level write down. */
function loadedStatus([kind, level]: readonly [string, number]): Status {
    const type = STATUS_CODECS.load(kind)
    return type.make(level, type)
}

function loadedUnit(unit: SavedUnit, teams: readonly Team[], card: (saved: SavedCard) => Card): UnitState {
    const cards = (saved: readonly SavedCard[]) => saved.map(card)
    return {
        spec: {
            name: unit.name, sprite: loadedVisual(unit.sprite), team: teams[unit.team], controller: unit.controller,
            position: new Vector2(...unit.position), direction: new Vector2(...unit.direction),
            hearts: unit.hearts.map(([kind, isEmpty]) => new Heart(HEART_NAMES.of(kind), isEmpty)),
            decks: unit.decks.map(() => []), unlimited: cards(unit.unlimited), items: unit.items.map(name => ITEM_NAMES.of(name)),
            usables: unit.usables.map(([name, charges]) => new Carried(USABLE_NAMES.of(name), charges)),
            decisive: unit.decisive, zone: unit.zone ? loadedArea(unit.zone) : null,
            hitbox: loadedHitbox(unit.hitbox),
        },
        hand: cards(unit.hand),
        decks: unit.decks.map(deck => ({ pile: cards(deck.pile), discard: cards(deck.discard) })),
        cursor: unit.cursor, homes: unit.homes.map(([saved, deck]) => [card(saved), deck]),
        statuses: unit.statuses.map(loadedStatus),
        bases: unit.bases,
    }
}
