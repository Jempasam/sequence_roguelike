import { Observable } from "../../../base/Observable"
import type { Rng } from "../../../base/Rng"
import type { Battle } from "../../../battle/Battle"
import type { Unit } from "../../../battle/Unit"
import type { Card } from "../../../card/Card"
import { CardChain } from "../../../card/CardChain"
import { CONSEQUENCES } from "../../../consequence/ConsequenceStore"
import type { ConsequenceStore } from "../../../consequence/ConsequenceStore"

import { deckChain } from "../../Bot"
import { handCards } from "../../lookaheadHelpers"
import { depthOrOwn, planIn, ROOT_DEPTH } from "../../UnitController"
import type { BattlePlan, UnitController } from "../../UnitController"

import { Blocks } from "../funnel/blocks"
import { candidateKey, reserve, sequences, usableChoices, withVariants } from "../funnel/candidates"
import type { Candidate } from "../funnel/candidates"
import { cardIsValid } from "../funnel/cardIsValid"
import { chainIsGood } from "../funnel/chainIsGood"
import type { Played } from "../funnel/chainIsGood"
import { chainIsValid } from "../funnel/chainIsValid"
import { REWRITES } from "../funnel/RewriteStore"
import type { RewriteStore } from "../funnel/RewriteStore"
import { Scene } from "../funnel/Scene"
import { compare, keep, sample } from "../funnel/selection"

import { CORTEX_DEFAULTS } from "./CortexParameters"
import type { CortexParameters } from "./CortexParameters"
import { encodeSituation } from "./encoding"
import type { Situation } from "./encoding"
import type { CortexNetwork } from "./Network"
import { outlookOf } from "./outlook"
import { inSight } from "./sight"

/** What a cortex scored for a decision. */
export interface CortexScoring {
    readonly unit: Unit
    readonly view: Battle
    readonly reserve: readonly Card[]
    readonly candidates: readonly Candidate[]

    /** What a candidate of this decision is foreseen to do. */
    readonly outlook: (candidate: Candidate) => Float32Array

    readonly situation: Situation
}

/** The chains a cortex played on copies of the battle, and how each went. */
export interface CortexTrials {
    /** The situation of the decision, holding the chains played only. */
    readonly situation: Situation

    /** How each of its chains went after one round, in their order. */
    readonly values: readonly number[]
}

/**
 * Looks at the chains its unit could play, has a network score them all, then plays the best on copies of
 * the battle and keeps the one that goes best. With a single finalist and nothing explored, the network
 * chooses alone. Asked by another AI to guess its unit, it always chooses alone.
 */
export class CortexAi implements UnitController {

    constructor(
        private readonly rng: Rng,
        private readonly network: CortexNetwork,
        private readonly usables: boolean = true,
        public readonly parameters: CortexParameters = CORTEX_DEFAULTS,
        private readonly sheets: ConsequenceStore = CONSEQUENCES,
        private readonly rewrites: RewriteStore = REWRITES,
    ){}


    /** Told of what it scored for each decision of its own, for whoever measures it. */
    public readonly scored = new Observable<CortexScoring>(error => { throw error })

    /** Told of the chains it played for each decision of its own, for whoever learns from them. */
    public readonly evaluated = new Observable<CortexTrials>(error => { throw error })

    public decide(unit: Unit, view: Battle, depth: number): BattlePlan {
        const sighted = inSight(unit, view, () => this.rng.int(2 ** 31))
        const chosen = this.#search(sighted.unit, sighted.view, depth)
        if(!chosen) return { chain: new CardChain() }
        const chain = new CardChain(chosen.cards)
        const usables = chosen.usables.map(at => sighted.unit.usables[at])
        const plan = usables.length === 0 ? { chain } : { chain, usables }
        // A PLAN MADE IN A COPY IS SAID AGAIN WITH THE CARDS OF THE VIEW GIVEN //
        return sighted.view === view ? plan : planIn(view, unit, sighted.unit, plan)
    }


    #search(unit: Unit, view: Battle, depth: number): Candidate|undefined {
        const p = this.parameters
        const root = depth === ROOT_DEPTH
        const held = keep(reserve(unit, view), cardIsValid)
        const scene = new Scene(view, unit, p.positions, depthOrOwn(depth, p.guessDepth), this)
        const known = new Map<Unit, Blocks>()
        const blocksOf = (other: Unit): Blocks => {
            const found = known.get(other)
                ?? new Blocks(other, view.cardsOf(other), this.sheets, this.rewrites)
            known.set(other, found)
            return found
        }
        const blocks = blocksOf(unit)
        const candidates = this.#candidates(unit, view, held, scene, blocks)
        if(candidates.length === 0) return undefined

        // THE NETWORK SCORES THEM ALL, EACH WITH WHAT IT IS FORESEEN TO DO //
        const outlook = (candidate: Candidate): Float32Array => outlookOf(scene, blocks, blocksOf, candidate)
        const situation = encodeSituation(unit, view, held, candidates, outlook)
        const scores = this.network.score(situation)
        if(root) this.scored.notify({ unit, view, reserve: held, candidates, outlook, situation })
        const ranked = candidates.map((_, at) => at).sort((first, second) => scores[second] - scores[first])
        const finalists = root ? p.finalists : 1
        const explored = root ? p.explored : 0
        if(finalists <= 1 && explored === 0) return candidates[ranked[0]]

        // THE FINALISTS AND THE EXPLORED ARE PLAYED //
        const tried = [...ranked.slice(0, finalists), ...sample(ranked.slice(finalists), explored, this.rng)]
        const judges = chainIsGood(scene, 1)
        const played: Played[] = tried.map(at => judges.oneRound(candidates[at]))
        let best = 0
        for(let at = 1; at < played.length; at++){
            if(compare(played[at], played[best]) < 0) best = at
        }
        if(root){
            const kept = tried.map((_, at) => at).filter(at => Number.isFinite(played[at][0]))
            this.evaluated.notify({
                situation: { ...situation, chains: kept.map(at => situation.chains[tried[at]]) },
                values: kept.map(at => played[at][0]),
            })
        }
        return candidates[tried[best]]
    }

    /** The plans looked at: chains that read whole, with usables and variants, drawn past a number. */
    #candidates(unit: Unit, view: Battle, held: readonly Card[], scene: Scene, blocks: Blocks): Candidate[] {
        const p = this.parameters
        const deck = view.cardsOf(unit)
        const rows = sequences(held, unit.stats.chainSize.value, p.rows, this.rng)
            .filter(row => blocks.isValid(row))
        const valid: Candidate[] = usableChoices(unit, this.usables)
            .flatMap(usables => rows.map(row => ({ cards: row, usables })))
        const variants = withVariants(sample(valid, p.rows, this.rng), scene, blocks, p.turnVariants)
        const candidates = sample(variants, p.candidates, this.rng)

        // THE HAND AS THE DECK AI READS IT IS ALWAYS LOOKED AT //
        const asDeck: Candidate = { cards: deckChain(unit, handCards(unit, view)).cards, usables: [] }
        const read = candidateKey(asDeck)
        if(!candidates.some(each => candidateKey(each) === read) && chainIsValid(asDeck.cards, deck)){
            candidates.push(asDeck)
        }
        return candidates
    }
}
