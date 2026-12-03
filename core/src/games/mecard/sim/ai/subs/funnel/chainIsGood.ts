import type { Battle } from "../../../battle/Battle"
import type { Unit } from "../../../battle/Unit"
import { CardChain } from "../../../card/CardChain"
import { rulesOf, STANDARD_NOTATION } from "../../../evaluation/notation"
import { RoundJudge } from "../../../evaluation/RoundJudge"
import { cardsInHand, loadBattle, savedCard } from "../../../save/battleSave"

import { commitOthers, deckPlan, handCards, playNextRound } from "../../lookaheadHelpers"

import type { Candidate } from "./candidates"
import type { Scene } from "./Scene"
import { compare } from "./selection"

/** What the note of a chain tried adds to the life of each side. */
const RULES = rulesOf(STANDARD_NOTATION)

/** How a candidate went once played: its score, then how near its foe it left the unit, negated. */
export type Played = readonly [value: number, closeness: number]

/** What a candidate the battle refuses gives. */
const REFUSED: Played = [-Infinity, -Infinity]

/**
 * A chain played on a copy of the battle against what the others are guessed to play, for one round, which
 * the copy may then be played further from.
 */
class Trial {

    /** @throws {@link Error} For a chain the battle refuses, such as a card played unlimited too often. */
    constructor(scene: Scene, { cards, usables }: Candidate){
        const copy = loadBattle(scene.save)
        const mine = copy.units[scene.unitIndex]
        const judge = new RoundJudge(copy, mine, RULES)
        if(usables.length > 0) copy.activate(mine, usables.map(at => mine.usables[at]))
        judge.chargeUsables(usables.length)
        const chain = cardsInHand(handCards(mine, copy), cards.map(savedCard), mine.unlimited)
        copy.commit(mine, new CardChain(chain))
        commitOthers(copy, scene.view, scene.plans)
        copy.endPreparation()
        copy.playRound()
        this.#copy = copy
        this.#mine = mine
        this.#judge = judge
    }


    /** Play the next round, every unit reading its hand from left to right, none when the battle is over. */
    public playNext(): void {
        if(this.#copy.phase !== "over") playNextRound(this.#copy, (_, each) => deckPlan(each))
    }

    /** How the battle stands for the unit now. It changes nothing: the copy may be played further. */
    public played(): Played {
        const mine = this.#mine
        const nearest = this.#copy.nearestEnemy(mine)
        const distance = mine.alive && nearest ? nearest.position.distance(mine.position) : 0
        return [this.#judge.score(), -distance]
    }


    readonly #copy: Battle
    readonly #mine: Unit

    /** What notes the rounds the copy plays, listening to it as long as it lives. */
    readonly #judge: RoundJudge
}

/** What judges the chains of a decision on copies of its battle. */
export interface ChainJudges {
    /** Is a chain good after one round? */
    oneRound(candidate: Candidate): Played

    /** Is it good after two? It goes on from the first one when its copy is still held. */
    twoRounds(candidate: Candidate): Played
}

/**
 * Is a chain good: played on a copy of the battle, for one round or two, and noted by a {@link RoundJudge}
 * as the {@link STANDARD_NOTATION} says: the life of each side, a win or a loss, the statuses gained, the
 * cards left in hand, the enemies seen and the usables spent.
 *
 * @param finalists - How many copies are held at most to play their second round: those of the best chains
 * of the first one, ties in the order they were judged, as {@link best} keeps them.
 */
export function chainIsGood(scene: Scene, finalists: number): ChainJudges {
    /** The copies that may play a second round, the best first. */
    const held: { readonly candidate: Candidate, readonly played: Played, readonly trial: Trial }[] = []
    return {
        oneRound(candidate){
            try {
                const trial = new Trial(scene, candidate)
                const played = trial.played()
                let at = held.length
                while(at > 0 && compare(played, held[at - 1].played) < 0) at--
                held.splice(at, 0, { candidate, played, trial })
                if(held.length > finalists) held.pop()
                return played
            }
            catch{
                return REFUSED
            }
        },
        twoRounds(candidate){
            // A copy plays its second round once: it is let go as it is taken.
            const at = held.findIndex(each => each.candidate === candidate)
            const found = at < 0 ? null : held.splice(at, 1)[0].trial
            try {
                const trial = found ?? new Trial(scene, candidate)
                trial.playNext()
                return trial.played()
            }
            catch{
                return REFUSED
            }
        },
    }
}
