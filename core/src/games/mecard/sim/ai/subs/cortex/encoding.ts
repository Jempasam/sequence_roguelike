import { featuresOf } from "../../../analysis/CardFeatures"
import type { Battle } from "../../../battle/Battle"
import { isLost } from "../../../battle/sight/sight"
import type { Unit } from "../../../battle/Unit"
import { groupOf } from "../../../card/Card"
import type { Card } from "../../../card/Card"
import { ACTION, BEAST, CARD, ELEMENT, MODULE, POTION, PREPARATION, SECRET } from "../../../card/CardType"
import { TurnCard } from "../../../card/subs/movement/TurnCard"
import { cardKey } from "../../../consequence/cardKey"

import { RandomAi } from "../../RandomAi"

import type { Candidate } from "../funnel/candidates"

import { followsDeck, HELD, knownOf } from "./sight"

const TYPES: readonly object[] = [ACTION, PREPARATION, ELEMENT, POTION, CARD, SECRET, MODULE, BEAST]

const RARITIES = 4
const MEASURES = 7
const EFFECTS = 3
const KEYWORD_BUCKETS = 48
const STATUS_BUCKETS = 16
const HEART_BUCKETS = 8
const STATS = 7
const PLACING = 14

/** How many numbers tell a card: rarity, types given and taken, shape, measure, effects, hashed words. */
export const CARD_FEATURES = RARITIES + (TYPES.length + 1) + (TYPES.length + 2) + 4
    + MEASURES + EFFECTS + KEYWORD_BUCKETS + 2 * STATUS_BUCKETS

/** The ways of playing a network is told of: the deck AI, and the random one. */
const KNOWN_PLAY = 2

/** How many numbers tell a unit: side, place, facing, life, stats, hashed hearts and statuses, its AI. */
export const UNIT_FEATURES = PLACING + STATS + HEART_BUCKETS + STATUS_BUCKETS + KNOWN_PLAY

/** How many buckets the names of the usables are hashed into. */
export const USABLE_BUCKETS = 16

/** The most units a situation tells, the one deciding among them. */
const MOST_UNITS = 12

/** How many places of a chain a network tells apart, the later ones read as the last. */
export const SHOWN_PLACES = 16

/** How many ways of knowing a card a network tells apart, see `Knowledge` of sight.ts. */
export const SHOWN_KINDS = 3

/** The most cards of the other units a situation tells, those of the nearest first. */
const MOST_SHOWN = 40

/** The distance a place is divided by, in meters: about an arena. */
const FAR = 9

/** A card of a situation, in a chain or in the reserve of the unit. */
export interface CortexCard {
    /** What tells it from the others, see {@link cardKey}. */
    readonly key: string

    /** The keys of the cards it holds, which stand for it when the network does not know its own. */
    readonly parts: readonly string[]

    readonly features: Float32Array

    /** The token of the card of the reserve that stands for it, -1 when none does. */
    readonly token: number
}

/** A candidate of a situation. */
export interface CortexChain {
    /** Its cards, by their place among the cards of the situation. */
    readonly cards: readonly number[]

    /** Its usables, by the bucket of their names. */
    readonly usables: readonly number[]

    /** What it is foreseen to do, see `outlookOf` of outlook.ts. */
    readonly outlook: ArrayLike<number>
}

/** A card the unit deciding knows of another, see `knownOf` of sight.ts. */
export interface ShownCard {
    /** Whose it is, by its place among the units of the situation. */
    readonly unit: number

    /** Its place among the cards of the situation. */
    readonly card: number

    /** Its place in the chain, 0 for a card of a hand. */
    readonly place: number

    /** How it is known: seen in a chain, deduced from a deck, or held in a hand. */
    readonly kind: number
}

/**
 * A decision as the network reads it. Its tokens are the units, the one deciding first, then the cards of
 * its reserve, then the cards it knows of the other units.
 */
export interface Situation {
    readonly units: readonly Float32Array[]

    /** The cards of the reserve, by their place among the cards. */
    readonly reserve: readonly number[]

    readonly cards: readonly CortexCard[]

    readonly shown: readonly ShownCard[]

    readonly chains: readonly CortexChain[]
}

/** The bucket a name falls in, the same in every process. */
export function bucketOf(name: string, buckets: number): number {
    let hash = 2166136261
    for(let at = 0; at < name.length; at++){
        hash = Math.imul(hash ^ name.charCodeAt(at), 16777619)
    }
    return (hash >>> 0) % buckets
}

const CARDS = new WeakMap<Card, Float32Array>()

/** The numbers that tell a card, found once for each card. */
export function cardFeatures(card: Card): Float32Array {
    const known = CARDS.get(card)
    if(known) return known
    const { signature, measure, effects, keywords } = featuresOf(card)
    const found = new Float32Array(CARD_FEATURES)
    let at = 0
    const put = (...values: number[]): void => {
        for(const value of values) found[at++] = value
    }
    const oneHot = (index: number, size: number): void => {
        found[at + index] = 1
        at += size
    }
    const typeIndex = (type: object): number => {
        const index = TYPES.indexOf(type)
        return index < 0 ? TYPES.length : index
    }
    // WHAT THE CARD IS //
    oneHot(card.rarity.rank, RARITIES)
    oneHot(typeIndex(signature.output), TYPES.length + 1)
    oneHot(signature.input ? 1 + typeIndex(signature.input) : 0, TYPES.length + 2)
    const direction = card instanceof TurnCard ? card.direction : null
    const choosable = card.variants().size > 0 ? 1 : 0
    put(choosable, (card.contents?.length ?? 0) / 4, direction?.x ?? 0, direction?.y ?? 0)
    // WHAT IT DID PLAYED ALONE //
    if(measure){
        put(
            1, measure.moved / 4, measure.turned, measure.damage / 4, measure.healed / 4, measure.shield / 4,
            measure.summoned / 2,
        )
    }
    else at += MEASURES
    const gifts = effects?.hearts.reduce((sum, gift) => sum + gift.count, 0) ?? 0
    put((effects?.onTarget.length ?? 0) / 3, (effects?.onSelf.length ?? 0) / 3, gifts / 4)
    // THE WORDS OF WHAT IT SAYS AND PUTS //
    for(const keyword of keywords) found[at + bucketOf(keyword.name, KEYWORD_BUCKETS)] += 1
    at += KEYWORD_BUCKETS
    for(const type of effects?.onTarget ?? []) found[at + bucketOf(type.name, STATUS_BUCKETS)] += 1
    at += STATUS_BUCKETS
    for(const type of effects?.onSelf ?? []) found[at + bucketOf(type.name, STATUS_BUCKETS)] += 1
    CARDS.set(card, found)
    return found
}

/** The numbers that tell a unit as another one, `self`, sees it. */
export function unitFeatures(unit: Unit, self: Unit, battle: Battle): Float32Array {
    const found = new Float32Array(UNIT_FEATURES)
    const away = unit.position.minus(self.position)
    const distance = away.length
    const toward = away.normalized
    const side = unit === self ? 0 : unit.team === self.team ? 1 : 2
    found[side] = 1
    const placing = [
        unit.position.x / battle.arena.width, unit.position.y / battle.arena.height,
        away.x / FAR, away.y / FAR, distance / FAR,
        unit.direction.x, unit.direction.y,
        toward ? self.direction.dot(toward) : 0,
        toward ? self.direction.right.dot(toward) : 0,
        toward ? -unit.direction.dot(toward) : 0,
        unit.life / 10,
    ]
    found.set(placing, 3)
    const { stats } = unit
    const values = [
        stats.strength.value / 5, stats.precision.value / 5, stats.move.value / 5, stats.meleeRange.value / 3,
        stats.throwRange.value / 3, stats.chainSize.value / 8, stats.mobility.value,
    ]
    found.set(values.map(value => Number.isFinite(value) ? value : 0), PLACING)
    for(const heart of unit.hearts.all){
        if(!heart.isEmpty) found[PLACING + STATS + bucketOf(heart.kind.name, HEART_BUCKETS)] += 0.2
    }
    for(const type of unit.statuses.keys()){
        found[PLACING + STATS + HEART_BUCKETS + bucketOf(type.name, STATUS_BUCKETS)] += 1
    }
    // HOW ANOTHER UNIT IS PLAYED, WHEN IT FOLLOWS ITS HAND OR CHANCE //
    if(unit !== self){
        const play = UNIT_FEATURES - KNOWN_PLAY
        const { controller } = unit
        if(followsDeck(unit)) found[play] = 1
        else if(controller instanceof RandomAi) found[play + 1] = 1
    }
    return found
}

/** The units a situation tells: the one deciding, then those it knows the place of, nearest first. */
function unitsOf(self: Unit, battle: Battle): Unit[] {
    const others = battle.units
        .filter(each => each !== self && each.alive && !isLost(each))
        .sort((first, second) => {
            return first.position.distance(self.position) - second.position.distance(self.position)
        })
    return [self, ...others].slice(0, MOST_UNITS)
}

/**
 * A decision of a unit, as the network reads it.
 *
 * @param reserve - The cards its chains may be made of, see `reserve` of the funnel.
 * @param candidates - The plans to score, which the chains of the situation follow one for one.
 * @param outlook - What each of them is foreseen to do.
 */
export function encodeSituation(
    unit: Unit, battle: Battle, reserve: readonly Card[], candidates: readonly Candidate[],
    outlook: (candidate: Candidate) => ArrayLike<number>,
): Situation {
    const told = unitsOf(unit, battle)
    const units = told.map(each => unitFeatures(each, unit, battle))
    const cards: CortexCard[] = []
    const places = new Map<Card, number>()
    const tokenOf = (card: Card): number => {
        let at = reserve.indexOf(card)
        if(at < 0) at = reserve.findIndex(each => groupOf(each) === groupOf(card))
        return at < 0 ? -1 : units.length + at
    }
    const placeOf = (card: Card): number => {
        let place = places.get(card)
        if(place === undefined){
            place = cards.length
            cards.push({
                key: cardKey(card), parts: (card.contents ?? []).map(cardKey),
                features: cardFeatures(card), token: tokenOf(card),
            })
            places.set(card, place)
        }
        return place
    }
    const held = reserve.map(placeOf)
    const chains = candidates.map(candidate => ({
        cards: candidate.cards.map(placeOf),
        usables: candidate.usables.map(at => bucketOf(unit.usables[at].usable.name, USABLE_BUCKETS)),
        outlook: outlook(candidate),
    }))
    const shown = told.flatMap((other, at) => {
        if(other === unit) return []
        const { knowledge, cards: known } = knownOf(unit, other, battle)
        return known.map((card, order) => ({
            unit: at, card: placeOf(card), kind: knowledge,
            place: knowledge === HELD ? 0 : Math.min(order, SHOWN_PLACES - 1),
        }))
    }).slice(0, MOST_SHOWN)
    return { units, reserve: held, cards, shown, chains }
}
