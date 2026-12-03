import { CONSEQUENCES } from "../../../consequence/ConsequenceStore"
import type { ConsequenceStore } from "../../../consequence/ConsequenceStore"
import { Observable } from "../../../base/Observable"
import type { Rng } from "../../../base/Rng"
import type { Battle } from "../../../battle/Battle"
import type { Unit } from "../../../battle/Unit"
import { CardChain } from "../../../card/CardChain"

import { deckChain } from "../../Bot"
import { handCards } from "../../lookaheadHelpers"
import { depthOrOwn } from "../../UnitController"
import type { BattlePlan, UnitController } from "../../UnitController"

import { Blocks } from "./blocks"
import { candidateKey, cardSetKey, reserve, sequenceKey, sequences, usableChoices, withVariants } from "./candidates"
import type { Candidate } from "./candidates"
import { bestCards, cardCanBeGood } from "./cardCanBeGood"
import { cardIsValid } from "./cardIsValid"
import { canBeGoodWalk, chainCanBeGood } from "./chainCanBeGood"
import { chainIsGood } from "./chainIsGood"
import type { Played } from "./chainIsGood"
import { chainIsValid } from "./chainIsValid"
import { chainSeemsGood, seemsGoodWalk } from "./chainSeemsGood"
import { FUNNEL_DEFAULTS } from "./FunnelParameters"
import type { FunnelParameters, Signals } from "./FunnelParameters"
import { predictedHits } from "./predictedHits"
import type { Hit } from "./predictedHits"
import { REWRITES } from "./RewriteStore"
import { bestReach } from "./rules/EndReadiness"
import type { RewriteStore } from "./RewriteStore"
import { Scene } from "./Scene"
import { best, keep, sample } from "./selection"
import { situationOf } from "./situation"

/** A candidate a funnel played on a copy of the battle. */
export interface FunnelTrial {
    readonly unit: Unit
    readonly candidate: Candidate
    readonly rounds: 1|2
    readonly played: Played

    /** What the heuristics on an imagined battle saw of it, read only when asked. */
    signals(): Signals
}

/** What a funnel decided for a unit. */
export interface FunnelDecision {
    /** The unit that decided, in the view it decided in. */
    readonly unit: Unit
    readonly view: Battle

    /** What it chose, none when nothing. */
    readonly chosen: Candidate|undefined

    /** The blows guessed to reach the unit as it plays what it chose, read only when asked. */
    predicted(): readonly Hit[]
}

/**
 * What the funnel AIs did in this process, for whoever measures them: the candidates entering each level, and
 * the chains played on a copy of a battle. Per thread: read it with `--jobs 1`.
 */
export const FUNNEL_COUNTS = { cards: 0, isValid: 0, canBeGood: 0, seemsGood: 0, isGood: 0 }

/**
 * Looks at every chain its unit could play, narrows them level by level, from the cheapest judge to the
 * truest, and plays the one left: `IsValid`, can it be put together; `CanBeGood`, may it be, whatever the
 * places; `SeemsGood`, does it on an imagined battle; `IsGood`, does it on a copy of the battle. No card has
 * a part of its own: the cards played unlimited are cards like the others.
 */
export class FunnelAi implements UnitController {

    /**
     * @param usables - Does it choose the usables of its unit?
     * @param sheets - What tells it what each card does.
     * @param rewrites - What tells it what the rows holding a preparation are rewritten into.
     */
    constructor(
        private readonly rng: Rng,
        private readonly usables: boolean = true,
        public readonly parameters: FunnelParameters = FUNNEL_DEFAULTS,
        private readonly sheets: ConsequenceStore = CONSEQUENCES,
        private readonly rewrites: RewriteStore = REWRITES,
    ){}


    /** Told of each candidate it played on a copy, for whoever learns from it. */
    public readonly evaluated = new Observable<FunnelTrial>(error => { throw error })

    /** Told of each decision once taken, for whoever measures it. */
    public readonly decided = new Observable<FunnelDecision>(error => { throw error })

    public decide(unit: Unit, view: Battle, depth: number): BattlePlan {
        const chosen = this.#search(unit, view, depth)
        if(!chosen) return { chain: new CardChain() }
        const chain = new CardChain(chosen.cards)
        if(chosen.usables.length === 0) return { chain }
        return { chain, usables: chosen.usables.map(at => unit.usables[at]) }
    }


    #search(unit: Unit, view: Battle, depth: number): Candidate|undefined {
        const p = this.parameters
        const { rng } = this
        const deck = view.cardsOf(unit)
        const blocks = new Blocks(unit, deck, this.sheets, this.rewrites)

        // CARDS //
        let cards = keep(reserve(unit, view), cardIsValid)
        FUNNEL_COUNTS.cards += cards.length
        const held = cards
        cards = bestCards(held, card => cardCanBeGood(card, held, blocks, p.weights), p.nbCardCanBeGood, rng)
        cards = keep(cards, cardIsValid)

        // CHAINS THAT READ WHOLE //
        const size = unit.stats.chainSize.value
        const rows = sequences(cards, size, p.nbChainIsValid, rng).filter(row => blocks.isValid(row))
        const valid: Candidate[] = usableChoices(unit, this.usables)
            .flatMap(usables => rows.map(row => ({ cards: row, usables })))
        FUNNEL_COUNTS.isValid += valid.length
        let candidates = sample(valid, p.nbChainIsValid, rng)

        // THE HAND AS THE DECK AI READS IT IS ALWAYS LOOKED AT //
        const asDeck: Candidate = { cards: deckChain(unit, handCards(unit, view)).cards, usables: [] }
        const read = candidateKey(asDeck)
        if(!candidates.some(each => candidateKey(each) === read) && chainIsValid(asDeck.cards, deck)){
            candidates.push(asDeck)
        }

        // CHAINS THAT CAN BE GOOD //
        FUNNEL_COUNTS.canBeGood += candidates.length
        const rough = canBeGoodWalk(unit, p.weights, blocks, situationOf(view, unit))
        candidates = best(candidates, chainCanBeGood(rough), p.nbChainCanBeGood, rng, {
            group: cardSetKey, perGroup: p.nbChainCanBeGoodPerCardSet,
        })

        // CHAINS THAT SEEM GOOD //
        const scene = new Scene(view, unit, p.positions, depthOrOwn(depth, p.guessDepth), this)
        const variants = withVariants(candidates, scene, blocks, p.turnVariants)
        FUNNEL_COUNTS.seemsGood += variants.length
        const blocksOf = (other: Unit): Blocks => {
            return new Blocks(other, view.cardsOf(other), this.sheets, this.rewrites)
        }
        const fine = seemsGoodWalk(scene, p.weights, blocks, blocksOf, bestReach(blocks, cards))
        const seeming = best(variants, chainSeemsGood(fine), p.nbChainSeemsGood, rng, {
            group: sequenceKey, perGroup: p.nbChainSeemsGoodPerSequence,
        })

        // CHAINS THAT ARE GOOD //
        const judges = chainIsGood(scene, p.nbChainIsGood)
        const judged = (rounds: 1|2) => {
            return (candidate: Candidate): Played => {
                FUNNEL_COUNTS.isGood++
                const played = rounds === 1 ? judges.oneRound(candidate) : judges.twoRounds(candidate)
                this.evaluated.notify({
                    unit, candidate, rounds, played, signals: () => fine.signals(candidate),
                })
                return played
            }
        }
        const finalists = best(seeming, judged(1), p.nbChainIsGood, rng)
        const [chosen] = best(finalists, judged(2), 1, rng)
        this.decided.notify({
            unit, view, chosen,
            predicted: () => {
                return predictedHits(scene, blocks, blocksOf, chosen ?? { cards: [], usables: [] })
            },
        })
        return chosen
    }
}
