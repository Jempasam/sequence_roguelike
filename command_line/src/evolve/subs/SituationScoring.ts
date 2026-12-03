import type { Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { ScoreWeights } from "@game/core-src/games/mecard/sim/evaluation/score"

import type { FightPool } from "../FightPool"
import type { Scoring, Trial } from "../Scoring"

/**
 * Notes weights on a few rounds played from the same situations: at each generation, the weights the search
 * stands at play new battles, each written down before one of its rounds drawn at random, so the situations
 * come from their beginning, their middle and their end.
 */
export class SituationScoring implements Scoring {

    /**
     * @param rows - How many rows of battles the arena has.
     * @param situations - How many situations a candidate is noted on, spread over the rows.
     * @param rounds - How many rounds are played from each.
     * @param score - How the judge weighs the life of the sides and the end of a battle.
     */
    constructor(
        private readonly pool: FightPool,
        private readonly rows: number,
        private readonly situations: number,
        private readonly rounds: number,
        private readonly score: ScoreWeights,
    ){}


    public get told(): string {
        return `${this.situations} situations de ${this.rounds} round(s)`
    }

    public async prepare(mean: Weights, generation: number): Promise<Trial> {
        const draw = `generation-${generation}`
        const seedOf = (at: number) => generation * 1_000_003 + at
        const photos = await Promise.all(Array.from({ length: this.situations }, (_, at) => {
            return this.pool.play<"photo">({
                kind: "photo", weights: mean, suite: 0, draw, seed: seedOf(at),
                row: at % this.rows, game: Math.floor(at / this.rows),
            })
        }))
        const found = photos.filter(each => each !== null)
        return weights => Promise.all(found.map((situation, at) => {
            return this.pool.play<"segment">({
                kind: "segment", weights, situation, seed: seedOf(at), rounds: this.rounds, score: this.score,
            })
        }))
    }
}
