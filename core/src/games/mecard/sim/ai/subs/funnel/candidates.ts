import { cardKey } from "../../../analysis/CardSheetStore"
import type { Rng } from "../../../base/Rng"
import type { Battle } from "../../../battle/Battle"
import type { Unit } from "../../../battle/Unit"
import { groupOf, playedUnlimited } from "../../../card/Card"
import type { Card } from "../../../card/Card"
import { TurnCard } from "../../../card/subs/movement/TurnCard"

import { handCards } from "../../lookaheadHelpers"

import { rowKey } from "./blocks"
import type { Blocks } from "./blocks"
import type { Scene } from "./Scene"
import { turnCandidates } from "./turnVariants"
import type { TurnVariantName } from "./turnVariants"
import { World } from "./World"

/** A plan a funnel looks at. */
export interface Candidate {
    /** The cards of the chain, in order. */
    readonly cards: readonly Card[]

    /** The usables it uses, by their place on the belt of the unit. */
    readonly usables: readonly number[]
}

/**
 * Everything a chain of a unit may be made of: the cards of its hand it knows, and one card of each group it
 * plays unlimited, the turns standing for one card whose direction is chosen later.
 */
export function reserve(unit: Unit, battle: Battle): Card[] {
    const groups = new Map<object, Card>()
    for(const card of unit.unlimited) if(!groups.has(groupOf(card))) groups.set(groupOf(card), card)
    return [...handCards(unit, battle), ...groups.values()]
}

/** How many rows of each length, from 0 to `size`, some cards make, each card taken once. */
function rowCounts(cards: number, size: number): number[] {
    const counts = [1]
    for(let length = 1; length <= Math.min(cards, size); length++){
        counts.push(counts[length - 1] * (cards - length + 1))
    }
    return counts
}

/** Rows drawn at random, each as likely as any other, the empty one included, those drawn twice kept once. */
function drawnRows(cards: readonly Card[], counts: readonly number[], draws: number, rng: Rng): Card[][] {
    const total = counts.reduce((sum, count) => sum + count, 0)
    const found = new Map<string, Card[]>()
    for(let draw = 0; draw < draws; draw++){
        let left = rng.next() * total
        const length = Math.max(0, counts.findIndex(count => (left -= count) < 0))
        const pool = [...cards]
        const row = Array.from({ length }, () => pool.splice(rng.int(pool.length), 1)[0])
        found.set(rowKey(row), row)
    }
    return [...found.values()]
}

/**
 * Every row of at most `size` of some cards, each card taken once, the empty one included. Two rows of the
 * same cards in the same order are one, whichever copy of a card they take.
 *
 * @param most - Past that many rows, only as many are drawn at random: a big hand and a long chain make more
 * rows than can be listed.
 */
export function sequences(cards: readonly Card[], size: number, most: number, rng: Rng): Card[][] {
    const counts = rowCounts(cards.length, size)
    if(counts.reduce((sum, count) => sum + count, 0) > most) return drawnRows(cards, counts, most, rng)
    const found: Card[][] = []
    const used = cards.map(() => false)
    const row: Card[] = []
    const extend = (): void => {
        found.push([...row])
        if(row.length >= size) return
        const tried = new Set<Card>()
        for(let at = 0; at < cards.length; at++){
            if(used[at] || tried.has(cards[at])) continue
            tried.add(cards[at])
            used[at] = true
            row.push(cards[at])
            extend()
            row.pop()
            used[at] = false
        }
    }
    extend()
    return found
}

/** Every set of usables a unit may use, by their places on its belt, none first: only none when disabled. */
export function usableChoices(unit: Unit, enabled: boolean): number[][] {
    let choices: number[][] = [[]]
    if(!enabled) return choices
    unit.usables.forEach((carried, at) => {
        if(!carried.spent) choices = [...choices, ...choices.map(choice => [...choice, at])]
    })
    return choices
}

export function candidateKey({ cards, usables }: Candidate): string {
    return `${usables.join(",")}/${rowKey(cards)}`
}

/** What tells the candidates holding the same cards, whatever their order. */
export function cardSetKey({ cards, usables }: Candidate): string {
    return `${usables.join(",")}/${cards.map(cardKey).sort().join("|")}`
}

const GROUP_NAMES = new WeakMap<object, string>()
let groups = 0

/** What tells the candidates of the same cards in the same order, whatever their variants. */
export function sequenceKey({ cards, usables }: Candidate): string {
    const named = cards.map(card => {
        if(card.variants().size === 0) return cardKey(card)
        const group = groupOf(card)
        let name = GROUP_NAMES.get(group)
        if(!name){
            name = `variant:${++groups}`
            GROUP_NAMES.set(group, name)
        }
        return name
    })
    return `${usables.join(",")}/${named.join("|")}`
}

/**
 * The candidates with every variant of their cards: a turn faces each way its variants give in the world
 * imagined as it plays, so "toward the enemy" after a step is not the same; another card with variants is
 * tried as each of them. The candidates ending up alike are one.
 */
export function withVariants(
    candidates: readonly Candidate[], scene: Scene, blocks: Blocks, turns: readonly TurnVariantName[],
): Candidate[] {
    const worlds = new Map<string, World>()
    /** The world once a row of cards was played after some usables. */
    const worldAfter = (usables: readonly number[], row: readonly Card[]): World => {
        const key = candidateKey({ cards: row, usables })
        let world = worlds.get(key)
        if(!world){
            const played = [...usables.map(at => blocks.usable(at)), ...blocks.of(row)]
            world = played.reduce((before, block) => before.after(block), World.start(scene))
            worlds.set(key, world)
        }
        return world
    }
    const { unlimited } = scene.unit
    const found = new Map<string, Candidate>()
    for(const { cards, usables } of candidates){
        const row: Card[] = []
        const extend = (): void => {
            const at = row.length
            if(at === cards.length){
                const candidate = { cards: [...row], usables }
                found.set(candidateKey(candidate), candidate)
                return
            }
            const card = cards[at]
            let options: readonly Card[] = [card]
            if(card.variants().size > 0){
                const free = playedUnlimited([...row, card], unlimited)[at]
                const all = card instanceof TurnCard
                    ? turnCandidates(turns, worldAfter(usables, row))
                    : [...card.variants().values()]
                // A card played unlimited is only any of those the unit plays so.
                const allowed = free ? all.filter(each => unlimited.includes(each)) : all
                if(allowed.length > 0) options = allowed
            }
            for(const option of options){
                row.push(option)
                extend()
                row.pop()
            }
        }
        extend()
    }
    return [...found.values()]
}
