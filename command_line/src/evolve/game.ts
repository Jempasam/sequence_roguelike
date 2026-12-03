import { FunnelAi } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelAi"
import { DEFAULT_WEIGHTS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import type { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import type { ScoreWeights } from "@game/core-src/games/mecard/sim/evaluation/score"
import { saveBattle } from "@game/core-src/games/mecard/sim/save/battleSave"
import type { BattleSave } from "@game/core-src/games/mecard/sim/save/battleSave"

import type { FightResult } from "../sim/fight"
import { funnelParameters } from "../sim/funnelSettings"
import { planOf } from "../sim/options"
import { playGame } from "../sim/scenario"
import type { Setup } from "../sim/scenario"
import { parseStrategy } from "../sim/strategies"
import type { Strategy } from "../sim/strategies"

import { choiceOf } from "./choice"
import { playSegment } from "./segment"

/** Battles of one sort a search plays. */
export interface Suite {
    /** The command line of `sim` describing them. */
    readonly args: readonly string[]

    /**
     * Who plays the foes against the weights: the funnel AI of the arena with the default weights, the
     * `random` AI, or whoever the command line says, none.
     */
    readonly rival: "defaults"|"random"|null
}

/** What every battle of a search shares, plain data a thread may be sent. */
export interface Arena {
    readonly suites: readonly Suite[]

    /** The settings of the funnel AI whose weights are searched, as written between its parentheses. */
    readonly funnel: string
}

/** A battle of the arena, played with some weights. */
export interface Drawn {
    readonly weights: Weights

    /** The suite of the arena it is of. */
    readonly suite: number

    /** What the battle is drawn from, with its row and its number: the weights do not change it. */
    readonly draw: string

    /** The row of the table it is of, and its number in it. */
    readonly row: number
    readonly game: number
}

/** A whole battle to play. */
export interface FightJob extends Drawn {
    readonly kind: "fight"
}

/** A battle to play, to write down how it stood before one of its rounds. */
export interface PhotoJob extends Drawn {
    readonly kind: "photo"

    /** What the round written down is drawn from. */
    readonly seed: number
}

/** Some rounds to play from a battle written down. */
export interface SegmentJob {
    readonly kind: "segment"
    readonly weights: Weights
    readonly situation: BattleSave

    /** The seed of the random numbers of the AI, the same for any weights. */
    readonly seed: number
    readonly rounds: number

    /** How the judge weighs the life of the sides and the end of the battle. */
    readonly score: ScoreWeights
}

/** A battle written down, in which the hero is only asked what it would play. */
export interface ChoiceJob {
    readonly kind: "choice"
    readonly weights: Weights
    readonly situation: BattleSave

    /** The seed of the random numbers of the AI, the same for any weights. */
    readonly seed: number
}

export type Job = FightJob|PhotoJob|SegmentJob|ChoiceJob

/** What a whole battle gave. */
export type Played = Pick<FightResult, "outcome"|"soft"|"foesLeft">

/**
 * What each job gives: a photo gives none for a battle that could never be written down, a choice none for a
 * situation the hero cannot decide in.
 */
export interface Results {
    readonly fight: Played
    readonly photo: BattleSave|null
    readonly segment: number
    readonly choice: string|null
}

/** A battle written down, none while a process goes on, when it cannot be. */
function savedAtRest(battle: Battle): BattleSave|null {
    try {
        return saveBattle(battle)
    }
    catch{
        return null
    }
}

/** What does the jobs of an arena, the hero led by a funnel AI with the weights of each job. */
export async function playerOf({ suites, funnel }: Arena): Promise<(job: Job) => Results[Job["kind"]]> {
    const plans = await Promise.all(suites.map(suite => planOf(suite.args)))
    const parameters = funnelParameters(funnel, {}, "--funnel")
    const funnelOf = (weights: Weights, rng: Rng) => new FunnelAi(rng, true, { ...parameters, weights })
    const strategyOf = (weights: Weights): Strategy => ({
        name: "evolve", usables: true, deck: false, choosesUsables: true,
        ai: rng => funnelOf(weights, rng),
    })

    /** What plays the foes of a suite, none when its command line says it. */
    const rivalOf = ({ rival }: Suite): Strategy|null => {
        if(rival === null) return null
        return rival === "random" ? parseStrategy("random", "rival") : strategyOf(DEFAULT_WEIGHTS)
    }
    const rivals = suites.map(rivalOf)

    /** Play the battle drawn, its hero led by the weights. */
    const play = ({ weights, suite, draw, row, game }: Drawn, watch?: Setup["beforeRound"]): Played => {
        const plan = plans[suite]
        const { setup } = plan.variants[0]
        const rival = rivals[suite]
        const ai = { ...setup.ai, kit: strategyOf(weights), foes: rival ?? setup.ai.foes }
        const watched = { ...setup, ai, beforeRound: watch }
        const { outcome, soft, foesLeft } = playGame(plan.rows[row], game, draw, watched)
        return { outcome, soft, foesLeft }
    }

    return job => {
        if(job.kind === "fight") return play(job)
        if(job.kind === "choice") return choiceOf(job.situation, funnelOf(job.weights, new Rng(job.seed)))
        if(job.kind === "segment"){
            const ai = funnelOf(job.weights, new Rng(job.seed))
            return playSegment(job.situation, ai, job.rounds, job.score)
        }
        const saves: BattleSave[] = []
        play(job, battle => {
            const save = savedAtRest(battle)
            if(save) saves.push(save)
        })
        return new Rng(job.seed).pick(saves) ?? null
    }
}
