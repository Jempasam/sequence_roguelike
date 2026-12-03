import { joinText } from "../../../../semantic"
import type { Text } from "../../../../semantic"
import type { Action, Pose, UnitContext } from "../battle/Action"
import type { Indicator, Preview } from "../battle/preview/Preview"
import type { PreviewContext } from "../battle/preview/PreviewContext"
import type { Battle } from "../battle/Battle"
import type { Unit } from "../battle/Unit"

import { composable } from "./Card"
import type { Card, RewriteContext, RewriteSpot } from "./Card"
import type { CardNode } from "./CardNode"
import { ACTION, CARD, PREPARATION } from "./CardType"
import type { CardType, PrepPhase, Preparation } from "./CardType"
import { read, takes, treeEnd } from "./Reading"
import type { Reading } from "./Reading"

/** What cards in a row give at the end of the preparation, once every card rewriting it is rewritten. */
export interface Resolution {
    /** The row once rewritten. */
    readonly cards: readonly Card[]

    /** The same, ready to be read. */
    readonly chain: CardChain

    /**
     * For each card of the row rewritten, where the cards of the row given it stands for stood: itself when it
     * is still there, a card a preparation gave standing for that preparation and what it took away.
     */
    readonly sources: readonly (readonly number[])[]

    /** What each card gives, none for a card greyed out. */
    readonly values: readonly unknown[]

    /** Does what each card gives hang on a chance a preview could only guess? */
    readonly guessed: readonly boolean[]

    /** The row rewritten as it reads. */
    readonly reading: Reading

    /** Where the preparations acting on the battle stood in the row given: they play, whatever they gave. */
    readonly acting: readonly number[]
}

/** What a tree of a chain gave, read from its first card. */
export interface Built<T = unknown> {
    /** The last card of the tree. */
    readonly last: number

    /** What its first card gives. */
    readonly value: T
}

/** What a chain tells of the way it is read, for whoever follows it. A copy of a chain tells nothing. */
export interface ChainWatcher {
    /** A tree was built, to be played: its first card and its last. */
    activated(first: number, last: number): void

    /** A card that was to be played could not be built, an input missing. */
    invalid(index: number): void

    /** Its cards changed, or its cursor moved. */
    changed(): void
}

/** How cards were rewritten by a preparation: where each came from, and what hangs on what. */
export interface Rewriting {
    /** For each card now, where the cards of the row given it stands for stood. */
    readonly sources: readonly (readonly number[])[]

    /** Does each card now stand where it is by a chance a preview guessed? */
    readonly drawn: readonly boolean[]

    /**
     * Where the preparations acting on the battle stood in the row given, with the cards they took away: they
     * play, whatever they gave.
     */
    readonly acted: readonly number[]
}

/** What a root of a chain would do, as a viewer may know it. */
export interface RootPreview {
    /**
     * What it would do, none when it cannot be shown: a card greyed out, a start effect, a chance, or nested
     * cards the viewer may not see.
     */
    readonly preview: Preview|null

    /** Where the unit would stand and face before it. */
    readonly start: Pose

    /** Does it start from a pose the viewer cannot be sure of, after a root that could not be shown? */
    readonly uncertain: boolean
}

/** A node of a chain, as a viewer sees it. */
export interface ChainView {
    readonly card: Card

    /** Its place in the row. */
    readonly index: number

    readonly inputs: readonly (ChainView|null)[]
}

/**
 * What a unit plans for a round: a row of cards, each taking what the card on its right gives, and where
 * the reading of the row stands. It reads as trees, the roots, played one after the other.
 *
 * @remarks
 * A root is played when it gives actions or a start effect. A card not given its input, or under a root
 * that gives nothing to play, an element alone, is greyed out: it does nothing.
 *
 * The row is read twice in a round, in the same way: the type of a card is looked at first, then a card of
 * the type sought is built from those on its right. {@link CardChain.prepare} builds the preparations, all at
 * once, then {@link CardChain.next} builds the actions, turn after turn.
 */
export class CardChain {


    /** The cards, in the order of the row. */
    public readonly cards: Card[]

    /** The next card to read, the cards before it read already. */
    public cursor = 0

    /** What follows the reading, none by default. */
    public watcher: ChainWatcher|null = null

    /** The places of the cards another unit put in the row, which it did not plan itself. */
    public readonly borrowed = new Set<number>()

    constructor(cards: readonly Card[] = []){
        this.cards = [...cards]
    }


    /**
     * A hand read from left to right, as a bot plays it: a card taking an input takes the card that follows
     * it. A root that does not play is left out, so an element alone or an action missing its input does not
     * keep the others from playing. The reading stops at the first root the size would not hold.
     *
     * @param size - How many cards the chain holds at most.
     */
    public static leftToRight(hand: readonly Card[], size: number): CardChain {
        const chain = new CardChain()
        for(const root of new CardChain(hand).rootsWith(hand)){
            if(!root.active) continue
            if(chain.size + root.size > size) break
            chain.cards.push(...root.cards)
        }
        return chain
    }


    /** A copy of it, read as far, which tells nothing. */
    public copy(): CardChain {
        const copy = new CardChain(this.cards)
        copy.cursor = this.cursor
        for(const index of this.borrowed) copy.borrowed.add(index)
        return copy
    }

    /**
     * Put cards in the row, given by another unit, as they are given: at a place, those from there on shifted.
     * The reading moves on past them when it stood after the place, since they are given to be played at
     * once, not read.
     *
     * @returns Where the first of them stands.
     */
    public insert(at: number, cards: readonly Card[]): number {
        const shifted = [...this.borrowed].map(index => index >= at ? index + cards.length : index)
        this.borrowed.clear()
        for(const index of shifted) this.borrowed.add(index)
        this.cards.splice(at, 0, ...cards)
        cards.forEach((_, offset) => this.borrowed.add(at + offset))
        if(at <= this.cursor) this.cursor += cards.length
        this.watcher?.changed()
        return at
    }

    /**
     * What the tree starting at a card gives: each card built from what the card on its right gives, and
     * the last card of the tree. None when an input is missing. It touches nothing.
     */
    public get(first: number): Built|null {
        const card = this.cards[first] as Card|undefined
        if(!card) return null
        if(card.input === null) return { last: first, value: card.get(undefined) }
        if(!takes(card, this.cards[first + 1])) return null
        if(card.input === CARD){
            // Whatever follows is taken as it is, built or not: the cards, not what they give.
            const last = treeEnd(this.cards, first + 1)
            const tree = this.cards.slice(first + 1, last + 1)
            return { last, value: card.get(tree, tree) }
        }
        const input = this.get(first + 1)
        return input && { last: input.last, value: card.get(input.value, this.cards.slice(first + 1, input.last + 1)) }
    }

    /**
     * Read on to the next tree whose first card gives a type, and move past it. A card of another type is
     * skipped unbuilt, a card of the type that cannot be built is told invalid and skipped: neither costs
     * anything, the reading goes on.
     *
     * @returns What the tree gives, none at the end of the row.
     */
    public next<T>(type: CardType<T>): T|null {
        const found = this.#advance(type, (first, last) => this.watcher?.activated(first, last))
        return found ? found.built.value as T : null
    }

    /**
     * Read on as {@link CardChain.next} does, past the next tree giving a type, which is not told activated:
     * it is not to be played.
     *
     * @returns Where the tree stands, none at the end of the row.
     */
    public skip(type: CardType<unknown>): { readonly first: number, readonly last: number }|null {
        const found = this.#advance(type, () => {})
        return found ? { first: found.first, last: found.built.last } : null
    }

    /** The actions it has left to give, one for each tree, one after the other. It touches nothing. */
    public actionsLeft(): Action[] {
        const copy = this.copy()
        const actions: Action[] = []
        for(let next = copy.next(ACTION); next; next = copy.next(ACTION)) actions.push(next)
        return actions
    }

    /** Has it an action left to give? Reads up to the first one only. It touches nothing. */
    public hasActionLeft(): boolean {
        for(let first = this.cursor; first < this.cards.length; first++){
            if(this.cards[first].output === ACTION && this.get(first)) return true
        }
        return false
    }

    /**
     * Build the preparations of the row and rewrite it, the cursor left where it is, in rounds, each in two
     * phases. The prepfull preparations go first, from left to right: one sees the cards on its right as they
     * are written, its effect on the battle done just before when the battle plays, and what a rewrite gives
     * is read again in its place, so a fusion unfolding into a preparation rewrites it in turn. Then the
     * prepless one furthest on the right goes, which sees what the cards on its right became, and the round
     * ends: the next one starts over, so what it gave is first rewritten by the prepfull ones. It ends when a
     * round rewrites nothing. A card a preparation gave is never rewritten again by that same card, so
     * `Répétition, Répétition` ends: such a card is dropped. A preparation that could not be built in any
     * round, missing its input, stays in the row, greyed out.
     *
     * @param ctx - What chances are drawn with, none for a preview, which draws the first of each and marks
     * what hangs on it as guessed.
     * @param deck - The cards of the unit playing the row, which a card drawing from them draws from.
     * @param acting - The unit playing the row and its battle, at the real end of a preparation only: each
     * preparation then acts on the battle, just before it is rewritten. None for a preview or a trial.
     * @param trial - Is it a copy, rewritten to try a card in the place of another?
     */
    public prepare(
        ctx: RewriteContext|null, deck: readonly Card[] = [], acting: UnitContext|null = null, trial = false,
    ): Rewriting {
        const { cards } = this
        const sources: number[][] = cards.map((_, index) => [index])
        const drawn: boolean[] = cards.map(() => false)
        // The preparations whose rewrite gave each card, which never rewrite it again.
        const lineage: ReadonlySet<Card>[] = cards.map(() => new Set())
        const acted: number[] = []

        /** Drop the card at a place, a preparation it gave itself: it is never rewritten again by it. */
        const drop = (at: number): void => {
            for(const each of [cards, sources, drawn, lineage]) each.splice(at, 1)
            this.watcher?.changed()
        }

        /**
         * Rewrite the preparation built at a place, and the cards it takes and consumes with it.
         *
         * @returns Where what it gave starts, to be read again from there: a preparation among it is rewritten in turn.
         */
        const rewriteAt = (at: number, built: Built): number => {
            const card = cards[at]
            const { last } = built
            this.watcher?.activated(at, last)
            let guessing = false
            const spot: RewriteSpot = {
                previous: cards[at - 1] ?? null,
                next: cards[last + 1] ?? null,
                rest: cards.slice(last + 1),
                deck,
                trial,
                fits: candidate => fitsAt(cards, at, last, candidate, deck),
            }
            const preparation = built.value as Preparation
            if(acting){
                try {
                    preparation.prepare?.({ ...acting, spot })
                } catch(error){
                    acting.battle.report(error)
                }
            }
            const rewrite = preparation.rewrite(ctx ?? {
                pick: options => {
                    guessing = true
                    return options[0]
                },
            }, spot)
            // The tree goes, the cards on its right it consumed, and the cards on its left it took with it.
            const before = Math.min(Math.max(0, rewrite.before ?? 0), at)
            const start = at - before
            const replaced = last - at + 1 + Math.min(Math.max(0, rewrite.consumed), cards.length - last - 1)
            const taken: (Card|null)[] = cards.slice(at + 1, at + replaced)
            const takenFrom = sources.slice(at + 1, at + replaced)
            // A card given back as it was taken stands for itself: the screen greys it as itself.
            const kept = rewrite.cards.map(each => {
                const found = taken.indexOf(each)
                if(found >= 0) taken[found] = null
                return found
            })
            // A card the preparation gave stands for it and for the cards it took away, not given back.
            const gone = [
                ...sources.slice(start, at).flat(), ...sources[at],
                ...taken.flatMap((each, index) => each ? takenFrom[index] : []),
            ]
            const from = rewrite.cards.map((_, index) => kept[index] >= 0 ? takenFrom[kept[index]] : gone)
            if(rewrite.acting) acted.push(...gone)
            const wasDrawn = drawn.slice(start, at + replaced).some(Boolean) || guessing
            const gave = new Set([...lineage[at], card])
            cards.splice(start, before + replaced, ...rewrite.cards)
            sources.splice(start, before + replaced, ...from)
            drawn.splice(start, before + replaced, ...rewrite.cards.map(() => wasDrawn))
            lineage.splice(start, before + replaced, ...rewrite.cards.map(() => gave))
            this.watcher?.changed()
            return start
        }

        // Until a whole round rewrites nothing: what a rewrite gives, or takes away, may let a card that
        // found no input build, or give it another card to read.
        for(let again = true; again;){
            again = false

            // The prepfull ones, from left to right: they read preparations not rewritten yet, as they are written.
            let at = 0
            while(at < cards.length){
                if(cards[at].output !== PREPARATION){
                    at++
                } else if(lineage[at].has(cards[at])){
                    drop(at)
                    again = true
                } else {
                    const built = this.get(at)
                    if((built?.value as Preparation|undefined)?.phase === "prepfull"){
                        at = rewriteAt(at, built!)
                        again = true
                    } else {
                        at++
                    }
                }
            }

            // The prepless ones, from right to left, the first rewrite ending the round: they read what the cards
            // on their right became, so what it gave is first rewritten by the prepfull ones.
            for(let place = cards.length - 1; place >= 0; place--){
                if(cards[place].output !== PREPARATION) continue
                if(lineage[place].has(cards[place])){
                    drop(place)
                    again = true
                    break
                }
                const built = this.get(place)
                if((built?.value as Preparation|undefined)?.phase !== "prepless") continue
                rewriteAt(place, built!)
                again = true
                break
            }
        }

        // What no round could build, a preparation missing its input, stays in the row, greyed out.
        for(let at = 0; at < cards.length; at++){
            if(cards[at].output === PREPARATION && !this.get(at)) this.watcher?.invalid(at)
        }
        return { sources, drawn, acted }
    }

    /** How many cards it holds, a card holding others counting for one. */
    public get size(): number {
        return this.cards.length
    }

    /** The trees the row reads as, in the order they play. */
    public get roots(): readonly CardNode[] {
        return this.rootsWith([])
    }

    /**
     * The trees the row reads as, each card greyed out or not as it plays once the whole chain is rewritten.
     *
     * @param deck - The cards in sight of its unit, which a card drawing from them draws from.
     */
    public rootsWith(deck: readonly Card[]): readonly CardNode[] {
        return read(this.cards, this.activity(deck)).roots
    }

    /**
     * Does each card of the row play, once every preparation of the chain is rewritten, on a copy, each
     * chance taken as its first option: what the screen greys out.
     *
     * @param deck - The cards in sight of its unit, which a card drawing from them draws from.
     */
    public activity(deck: readonly Card[] = []): boolean[] {
        return activityOf(resolve(this.cards, null, deck), this.cards.length)
    }

    /** The roots in the order they play, each on one line: `Pas > Sort(Feu)`, `(rien)` when empty. */
    public toString(): string {
        const roots = this.roots
        return roots.length === 0 ? "(rien)" : roots.join(" > ")
    }

    /** The same, each card in the color of its rarity. */
    public toSemString(): Text {
        const roots = this.roots
        return roots.length === 0 ? "(rien)" : joinText(roots, " > ")
    }

    /**
     * What keeps it from being played by a unit, empty when it can be: only its size, since a card that
     * cannot play is greyed out.
     *
     * @param maxCards - How many cards the chain of the unit holds at most, a card holding others counting
     * for one: its `stats.chainSize`.
     */
    public problems(maxCards: number): string[] {
        return this.size > maxCards ? [`A chain holds ${maxCards} cards at most.`] : []
    }

    /** Is it ready to be played by a unit whose chain holds a number of cards at most? */
    public isValid(maxCards: number): boolean {
        return this.problems(maxCards).length === 0
    }

    /**
     * Move past the next tree whose first card gives a type, telling the cards that cannot be built on the way.
     *
     * @param found - Told where the tree stands, before the reading moves past it.
     */
    #advance(
        type: CardType<unknown>, found: (first: number, last: number) => void,
    ): { readonly first: number, readonly built: Built }|null {
        while(this.cursor < this.cards.length){
            const first = this.cursor
            const built = this.cards[first].output === type ? this.get(first) : null
            if(built) found(first, built.last)
            else if(this.cards[first].output === type) this.watcher?.invalid(first)
            this.cursor = built ? built.last + 1 : first + 1
            this.watcher?.changed()
            if(built) return { first, built }
        }
        return null
    }

    /**
     * What it gives at the end of the preparation, its chances drawn with a context.
     *
     * @param deck - The cards of the unit playing it, which a card drawing from them draws from.
     */
    public resolve(
        ctx: RewriteContext, deck: readonly Card[] = [], acting: UnitContext|null = null,
    ): Resolution {
        return resolve(this.cards, ctx, deck, acting)
    }

    /**
     * What each root would do, one after the other, from where the unit stands: each starts where the
     * one before would leave the unit. A root previews everything nested in it, since it is the one
     * playing its inputs: a nested card has no preview of its own. A root rewritten previews what it is
     * rewritten into, a fusion the cards it holds; one hanging on a chance is not shown.
     *
     */
    public preview(battle: Battle, unit: Unit): RootPreview[] {
        let pose: Pose = unit
        let uncertain = false
        const beforeSteps: ((ctx: PreviewContext) => Preview)[] = []
        const resolution = resolve(this.cards, null, battle.cardsOf(unit))
        const { sources, values, guessed } = resolution
        const made = resolution.reading.roots
        return this.roots.map(root => {
            const start = pose
            // The roots it was rewritten into: those whose card came from a card of its tree.
            const own = made.filter(each => {
                return sources[each.index].some(from => from >= root.index && from < root.index + root.size)
            })
            const acting = own.filter(each => each.card.output === ACTION)
            const showable = acting.length > 0 && acting.every(each => each.active && !guessed[each.index])
            if(!showable){
                const result = { preview: null, start, uncertain }
                // A root of actions that cannot be shown may move the unit: whatever follows is a guess.
                if(acting.length > 0) uncertain = true
                return result
            }
            const indicators: Indicator[] = []
            for(const each of acting){
                for(const before of beforeSteps){
                    const carried = before({ battle, unit, pose })
                    indicators.push(...carried.indicators)
                    pose = carried.pose
                }
                const preview = (values[each.index] as Action).preview({ battle, unit, pose })
                indicators.push(...preview.indicators)
                pose = preview.pose
                if(preview.beforeStep) beforeSteps.push(preview.beforeStep)
            }
            return { preview: { indicators, pose }, start, uncertain }
        })
    }

    /** The chain as a viewer sees it: the roots, and the cards nested in them. */
    public view(): ChainView[] {
        const view = (node: CardNode): ChainView => ({
            card: node.card,
            index: node.index,
            inputs: node.inputs.map(input => input ? view(input) : null),
        })
        return this.roots.map(view)
    }
}

/**
 * What cards in a row give at the end of the preparation, on a copy of them, in two passes: the preparations
 * are rewritten, as {@link CardChain.prepare} says, then the row is read from right to left, so each card is
 * given what the card on its right gives: a card not given its input is greyed out.
 *
 * @param ctx - What chances are drawn with, none for a preview, which draws the first of each and marks
 * what hangs on it as guessed.
 * @param deck - The cards of the unit playing the row, which a card drawing from them draws from.
 * @param acting - The unit playing the row and its battle, when each preparation is to act on the battle.
 */
export function resolve(
    row: readonly Card[], ctx: RewriteContext|null, deck: readonly Card[] = [],
    acting: UnitContext|null = null,
): Resolution {
    return resolved(row, ctx, deck, acting, false)
}

/**
 * What cards in a row give, as {@link resolve} says, the row maybe a trial.
 *
 * @param trial - Is it a copy, rewritten to try a card in the place of another?
 */
function resolved(
    row: readonly Card[], ctx: RewriteContext|null, deck: readonly Card[], acting: UnitContext|null,
    trial: boolean,
): Resolution {
    const chain = new CardChain(row)
    const { sources, drawn, acted } = chain.prepare(ctx, deck, acting, trial)
    const { cards } = chain
    const values: unknown[] = cards.map(() => undefined)
    const ok: boolean[] = cards.map(() => false)
    const guessed: boolean[] = cards.map(() => false)
    // Where the tree of each card ends, once it is built: what gave the input of the card on its left.
    const ends: number[] = cards.map((_, index) => index)
    for(let index = cards.length - 1; index >= 0; index--){
        const card = cards[index]
        const given = card.input !== null
        if(card.input === CARD){
            // Taken as it is: the cards themselves, whether the tree on the right is built or not.
            if(!takes(card, cards[index + 1])) continue
            const tree = cards.slice(index + 1, treeEnd(cards, index + 1) + 1)
            values[index] = card.get(tree, tree)
            ends[index] = index + tree.length
            ok[index] = true
            guessed[index] = drawn[index]
            continue
        }
        if(given && !(takes(card, cards[index + 1]) && ok[index + 1])) continue
        values[index] = card.get(given ? values[index + 1] : undefined, given ? cards.slice(index + 1, ends[index + 1] + 1) : undefined)
        if(given) ends[index] = ends[index + 1]
        ok[index] = true
        guessed[index] = drawn[index] || (given && guessed[index + 1])
    }
    return { cards, chain, sources, values, guessed, reading: read(cards), acting: acted }
}

/**
 * Does each card of a row play, from its resolution: when one of the cards it was rewritten into plays, or
 * when it is a preparation acting on the battle.
 *
 * @param length - How many cards the row given held.
 */
export function activityOf(resolution: Resolution, length: number): boolean[] {
    const active = new Array<boolean>(length).fill(false)
    resolution.sources.forEach((from, index) => {
        if(resolution.reading.active[index]) for(const source of from) active[source] = true
    })
    for(const from of resolution.acting) active[from] = true
    return active
}

/**
 * Would a card fit in the place of a tree of a row being resolved: tried on a copy, the rest
 * of the row rewritten as it would be, every chance taken as its first option, nothing acting. It fits when
 * it plays there, and the card on its left plays too when that card waits for an input: an element after a
 * spell, never a slash, which would play alone and leave the spell greyed out.
 */
function fitsAt(
    cards: readonly Card[], index: number, last: number, candidate: Card, deck: readonly Card[],
): boolean {
    const row = [...cards]
    row.splice(index, last - index + 1, candidate)
    const active = activityOf(resolved(row, null, deck, null, true), row.length)
    const left = row[index - 1] as Card|undefined
    return active[index] && (!left?.input || active[index - 1])
}

/**
 * When a card rewrites the chain, none for a card that is not a preparation. Told by building its
 * preparation, which touches nothing, with no input: its phase never depends on it.
 */
export function phaseOf(card: Card): PrepPhase|null {
    return card.output === PREPARATION ? (card.get(undefined) as Preparation).phase : null
}

/** What a card truly takes and gives, once rewritten: a preparation is read as the cards it becomes. */
export interface Signature {
    readonly input: CardType<unknown>|null
    readonly output: CardType<unknown>
}

/**
 * What a card truly takes and gives: its own types, or for a preparation, those of the cards it becomes on
 * its own, rewritten on a chain holding it alone, every chance taken as its first option, nothing acting.
 * What the first of them gives and the last takes; a preparation becoming nothing gives a preparation and
 * takes nothing. For searching a deck and for the halts, never for a battle, whose chains are rewritten
 * whole.
 */
export function signatureOf(card: Card): Signature {
    if(card.output !== PREPARATION) return { input: card.input, output: card.output }
    const { cards } = resolve([card], null)
    if(cards.length === 0) return { input: null, output: PREPARATION }
    return { input: cards[cards.length - 1].input, output: cards[0].output }
}

/**
 * Do cards in a row read whole, read by what they truly take and give: each given its input by the card on
 * its right, each head playable, none with variants to choose from, which no composite holds. For the
 * halts, which tie and upgrade cards.
 */
export function readsWhole(cards: readonly Card[]): boolean {
    if(!cards.every(composable)) return false
    const signatures = cards.map(signatureOf)
    for(let index = 0; index < signatures.length; index++){
        const { input } = signatures[index]
        if(input !== null && signatures[index + 1]?.output !== input) return false
    }
    for(let index = 0; index < signatures.length; index++){
        const { output } = signatures[index]
        if(output !== ACTION && output !== PREPARATION) return false
        while(index < signatures.length && signatures[index].input !== null) index++
    }
    return true
}
