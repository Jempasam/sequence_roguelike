import { Vector2 } from "../base/Vector2"
import { Arena } from "../battle/Arena"
import { Battle } from "../battle/Battle"
import { Team } from "../battle/Team"
import type { Unit } from "../battle/Unit"
import type { Card } from "../card/Card"
import { CardChain } from "../card/CardChain"
import { TurnCard } from "../card/subs/movement/TurnCard"
import { Heart } from "../heart/Heart"
import { RED_HEART } from "../heart/subs/RedHeartKind"
import { SHIELD_HEART } from "../heart/subs/ShieldHeartKind"
import type { StatusType } from "../status/Status"
import { Carried } from "../usable/Usable"
import type { Usable } from "../usable/Usable"

/** Where something lies seen from a unit, in meters: across toward its right, ahead where it faces. */
export interface Offset {
    readonly across: number
    readonly ahead: number
}

/** A status a unit came to hold, at the highest level it reached. */
export interface SheetStatus {
    readonly type: StatusType
    readonly level: number
}

/** What a block did to a target standing at a place. */
export interface PlaceEffect {
    /** Where the target stood from the unit, before the block. */
    readonly place: Offset

    /** The life it lost. */
    readonly damage: number

    /** The life it got back. */
    readonly heal: number

    /** The shield hearts it gained. */
    readonly shield: number

    readonly statuses: readonly SheetStatus[]

    /** Where the block moved it, from where it stood, in the frame of the unit before the block. */
    readonly shift: Offset
}

/** What a block did to the unit playing it, with nobody in its way. */
export interface SelfEffect {
    /** Where it ended, from where it stood, in its frame before the block. */
    readonly move: Offset

    /** Where it faces after it: in its frame before the block, or in the arena when {@link absolute}. */
    readonly facing: Offset

    /** Does it face the same way in the arena whatever way it faced, as a turn does? */
    readonly absolute: boolean

    readonly damage: number
    readonly heal: number
    readonly shield: number
    readonly statuses: readonly SheetStatus[]

    /** How many bodies it put in the battle. */
    readonly summoned: number
}

/** Whose side a target is on, from the unit playing a block. */
export type Side = "ally"|"foe"

/** What playing a block does, measured on small battles: see {@link measureBlock}. */
export interface CardSheet {
    /** The places where a foe was touched, and how. */
    readonly foe: readonly PlaceEffect[]

    /** The places where an ally was touched, and how. */
    readonly ally: readonly PlaceEffect[]

    readonly self: SelfEffect

    /** Whom the unit turns to, wherever they stand, as an aim does, none when nobody. */
    readonly turnsToward: Side|null

    /** Whom the unit goes to, wherever they stand, as a grapple does, none when nobody. */
    readonly movesToward: Side|null

    /** The longest move seen, in meters: how far it goes toward whom {@link movesToward} says. */
    readonly stride: number
}

/** The coordinates of a move in the frame of a unit facing a way. */
export function offsetOf(move: Vector2, facing: Vector2): Offset {
    return { across: move.dot(facing.right), ahead: move.dot(facing) }
}

/** The move that coordinates in the frame of a unit facing a way stand for. */
export function vectorOf(offset: Offset, facing: Vector2): Vector2 {
    return facing.right.times(offset.across).plus(facing.times(offset.ahead))
}

/** The stats of a unit that change how far its blocks move it and reach, each 1 for a unit with nothing. */
export const REACH_STATS = ["move", "meleeRange", "throwRange", "mobility", "size"] as const

/** The stats of {@link REACH_STATS} a unit has other than 1. */
export type ReachStats = Partial<Record<typeof REACH_STATS[number], number>>

/** What a sheet of a unit is measured with. */
export function reachStatsOf(unit: Unit): ReachStats {
    const stats: ReachStats = {}
    for(const name of REACH_STATS){
        const { value } = unit.stats[name]
        if(value !== 1) stats[name] = value
    }
    return stats
}

/** How far a target may stand from a measured place for what was measured there to hold, in meters. */
const NEAR = 0.75

/** The same ahead, past the grid, where the places are further apart. */
const FAR = 1.05

/** The side of the grid: places from `-REACH` to `REACH` across and ahead. */
const REACH = 3

/** Places further ahead than the grid, for what reaches far. */
const FAR_AHEAD: readonly number[] = [5, 7, 9]

/**
 * While the furthest of those is touched, the next one is tried, this much further, up to the limit: a long
 * shot, or a reach grown by the stats, is followed as far as it goes.
 */
const FAR_STEP = 2
const FAR_LIMIT = 21

/** Where the targets stand in turn: a square grid around the unit, and a few places far ahead. */
export const PLACES: readonly Offset[] = [
    ...Array.from({ length: (REACH * 2 + 1) ** 2 }, (_, index) => ({
        across: index % (REACH * 2 + 1) - REACH, ahead: Math.floor(index / (REACH * 2 + 1)) - REACH,
    })).filter(place => place.across !== 0 || place.ahead !== 0),
    ...FAR_AHEAD.map(ahead => ({ across: 0, ahead })),
]

/** What a block did to a target at a place, as measured at the nearest one, none when nothing reaches it. */
export function effectAt(effects: readonly PlaceEffect[], place: Offset): PlaceEffect|null {
    let found: PlaceEffect|null = null
    let best = Infinity
    for(const effect of effects){
        const across = effect.place.across - place.across
        const ahead = effect.place.ahead - place.ahead
        const far = effect.place.ahead > REACH
        if(Math.abs(across) > NEAR || Math.abs(ahead) > (far ? FAR : NEAR)) continue
        const distance = across * across + ahead * ahead
        if(distance < best){
            best = distance
            found = effect
        }
    }
    return found
}

/** A sheet of a block that does nothing the trials see. */
export const EMPTY_SHEET: CardSheet = {
    foe: [], ally: [], turnsToward: null, movesToward: null, stride: 0,
    self: {
        move: { across: 0, ahead: 0 }, facing: { across: 0, ahead: 1 }, absolute: false,
        damage: 0, heal: 0, shield: 0, statuses: [], summoned: 0,
    },
}

/** The side of the arena of the trials, the unit at its middle. */
const SIZE = 49
const CENTER = new Vector2(24, 24)

/** Where the foe that keeps the battle going stands, out of the reach of the places. */
const ANCHOR = new Vector2(2, 46)

/** The full and empty hearts of the unit and of a target, so both damage and healing show. */
const UNIT_HEARTS = 6
const TARGET_HEARTS = 10

/** What a trial plays, cards in a chain or a usable, and the stats of who plays it. */
interface Played {
    readonly cards: readonly Card[]
    readonly usable: Usable|null
    readonly stats: ReachStats
}

/** What one unit went through in a trial. */
interface Change {
    readonly move: Vector2
    readonly facing: Vector2
    readonly damage: number
    readonly heal: number
    readonly shield: number
    readonly statuses: readonly SheetStatus[]
}

interface Trial {
    readonly self: Change
    readonly target: Change|null
    readonly summoned: number
}

function hearts(count: number): Heart[] {
    const empty = Array.from({ length: count }, () => new Heart(RED_HEART, true))
    return [...Heart.many(RED_HEART, count), ...empty]
}

function shieldsOf(unit: Unit): number {
    return unit.hearts.all.filter(heart => heart.kind === SHIELD_HEART && !heart.isEmpty).length
}

/** One round of a small battle: the unit plays, a target maybe standing at a place; none when it fails. */
function trial(played: Played, facing: Vector2, target: { side: Side, place: Offset }|null): Trial|null {
    try {
        const battle = new Battle(new Arena(SIZE, SIZE), 1)
        const team = new Team("Sonde")
        const foes = new Team("Mannequins")
        const unit = battle.add({
            name: "sonde", team, controller: "player", position: CENTER, direction: facing,
            hearts: hearts(UNIT_HEARTS), decks: [[]],
            bases: { ...played.stats, chainSize: played.cards.length + 1 },
            usables: played.usable ? [new Carried(played.usable)] : [],
        })
        battle.add({
            name: "ancre", team: foes, controller: "player", position: ANCHOR, direction: Vector2.UP,
            hearts: hearts(TARGET_HEARTS), decks: [[]],
        })
        const dummy = target && battle.add({
            name: "mannequin", team: target.side === "ally" ? team : foes, controller: "player",
            position: CENTER.plus(vectorOf(target.place, facing)), direction: facing.opposite,
            hearts: hearts(TARGET_HEARTS), decks: [[]],
        })
        const statuses = new Map<Unit, Map<StatusType, number>>()
        const note = (event: { unit: Unit, type: StatusType, level: number }): void => {
            const { unit: holder, type, level } = event
            const held = statuses.get(holder) ?? new Map<StatusType, number>()
            statuses.set(holder, held)
            held.set(type, Math.max(level, held.get(type) ?? 0))
        }
        battle.signals.statusAdded.add(note)
        battle.signals.statusLeveled.add(note)
        const watch = (watched: Unit): () => Change => {
            const { position, life } = watched
            const shields = shieldsOf(watched)
            return () => {
                const shield = Math.max(0, shieldsOf(watched) - shields)
                const gained = watched.life - life - shield
                return {
                    move: watched.position.minus(position), facing: watched.direction,
                    damage: Math.max(0, -gained), heal: Math.max(0, gained), shield,
                    statuses: [...statuses.get(watched) ?? []].map(([type, level]) => ({ type, level })),
                }
            }
        }
        const self = watch(unit)
        const other = dummy && watch(dummy)
        battle.startRound()
        const units = battle.units.length
        unit.hand.push(...played.cards)
        battle.commit(unit, new CardChain(played.cards))
        if(played.usable) battle.activate(unit, unit.usables)
        battle.endPreparation()
        battle.playRound()
        if(battle.events.some(event => event.type === "error")) return null
        const summoned = Math.max(0, battle.units.length - units)
        return { self: self(), target: other ? other() : null, summoned }
    }
    catch{
        // A block that cannot be played there tells nothing.
        return null
    }
}

/** Did a block do anything to a target: hurt, heal, protect, mark or move it? */
function touched(change: Change): boolean {
    return change.damage > 0 || change.heal > 0 || change.shield > 0 || change.statuses.length > 0
        || change.move.length > 0.05
}

/** The share of the places off the way the unit faces at which a block must follow a target to be said to. */
const FOLLOWS = 0.7

/** How near the way to a target a facing or a move must be to be said to follow it, as a cosine. */
const ALIGNED = 0.9

/** What the trials with a target of a side show. */
interface SideTrials {
    readonly effects: readonly PlaceEffect[]
    readonly turns: boolean
    readonly moves: boolean
    readonly stride: number
}

function sideTrials(played: Played, side: Side): SideTrials {
    const effects: PlaceEffect[] = []
    let offAxis = 0
    let turned = 0
    let moved = 0
    let stride = 0
    const places = [...PLACES]
    // THE LIST GROWS AS FAR AS THE BLOCK REACHES //
    for(let at = 0; at < places.length; at++){
        const place = places[at]
        const found = trial(played, Vector2.UP, { side, place })
        if(!found?.target) continue
        const { self, target } = found
        if(touched(target)){
            effects.push({
                place, damage: target.damage, heal: target.heal, shield: target.shield,
                statuses: target.statuses, shift: offsetOf(target.move, Vector2.UP),
            })
            const furthest = place.across === 0 && place.ahead >= FAR_AHEAD[FAR_AHEAD.length - 1]
            if(furthest && place.ahead + FAR_STEP <= FAR_LIMIT){
                places.push({ across: 0, ahead: place.ahead + FAR_STEP })
            }
        }
        // The places the unit faces already tell nothing of whether it follows its target.
        const way = vectorOf(place, Vector2.UP).normalized!
        if(way.dot(Vector2.UP) > ALIGNED) continue
        offAxis++
        if(self.facing.dot(way) > ALIGNED) turned++
        const along = self.move.normalized
        if(along && self.move.length > 0.3 && along.dot(way) > ALIGNED){
            moved++
            stride = Math.max(stride, self.move.length)
        }
    }
    return {
        effects, stride,
        turns: offAxis > 0 && turned >= offAxis * FOLLOWS,
        moves: offAxis > 0 && moved >= offAxis * FOLLOWS,
    }
}

function measure(played: Played): CardSheet {
    const alone = trial(played, Vector2.UP, null)
    if(!alone) return EMPTY_SHEET
    // Facing another way tells a turn to a way of the arena from a turn relative to the unit.
    const aside = trial(played, Vector2.RIGHT, null)
    const absolute = !!aside && aside.self.facing.distance(alone.self.facing) < 0.01
    const { self, summoned } = alone
    const foe = sideTrials(played, "foe")
    const ally = sideTrials(played, "ally")
    const faced = absolute
        ? { across: self.facing.x, ahead: self.facing.y }
        : offsetOf(self.facing, Vector2.UP)
    return {
        foe: foe.effects,
        ally: ally.effects,
        turnsToward: foe.turns ? "foe" : ally.turns ? "ally" : null,
        movesToward: foe.moves ? "foe" : ally.moves ? "ally" : null,
        stride: Math.max(foe.stride, ally.stride),
        self: {
            move: offsetOf(self.move, Vector2.UP),
            facing: faced,
            absolute,
            damage: self.damage, heal: self.heal, shield: self.shield, statuses: self.statuses, summoned,
        },
    }
}

/**
 * What playing a block does, a whole tree of cards such as `Sort(Feu)`: one round of a small battle, the unit
 * alone, then with a foe and with an ally standing at each of {@link PLACES}, and further while it reaches.
 *
 * @param stats - Those of the unit that change how far it moves and reaches, none for a unit with nothing.
 * Its other stats, such as its strength, are those of a unit with nothing.
 * @remarks
 * About a hundred battles: kept by the {@link CardSheetStore}, so a block is measured once for each set of
 * stats. A hint, never a certainty: what hangs on a wall, on a third unit or on a chance is not told. A turn
 * alone is told without any battle: there are as many as directions, and each only faces its own.
 */
export function measureBlock(cards: readonly Card[], stats: ReachStats = {}): CardSheet {
    const [first] = cards
    if(cards.length === 1 && first instanceof TurnCard) return turnSheet(first)
    return measure({ cards, usable: null, stats })
}

/** The sheet of a turn: it faces its direction in the arena, and does nothing else. */
function turnSheet({ direction }: TurnCard): CardSheet {
    const facing = { across: direction.x, ahead: direction.y }
    return { ...EMPTY_SHEET, self: { ...EMPTY_SHEET.self, facing, absolute: true } }
}

/** What using a usable does, measured as {@link measureBlock}. */
export function measureUsable(usable: Usable, stats: ReachStats = {}): CardSheet {
    return measure({ cards: [], usable, stats })
}
