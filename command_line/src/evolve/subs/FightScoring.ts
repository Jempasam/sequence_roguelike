import type { Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

import type { FightPool } from "../FightPool"
import { fitness } from "../fitness"
import type { Scoring, Trial } from "../Scoring"

/** Notes weights on whole battles, new ones at each generation. */
export class FightScoring implements Scoring {

    /**
     * @param rows - How many rows of battles the arena has.
     * @param games - How many battles of each row a candidate plays.
     */
    constructor(
        private readonly pool: FightPool,
        private readonly rows: number,
        private readonly games: number,
    ){}


    public get told(): string {
        return `${this.rows * this.games} combats entiers`
    }

    public prepare(_: Weights, generation: number): Promise<Trial> {
        const draw = `generation-${generation}`
        return Promise.resolve(weights => {
            return Promise.all(Array.from({ length: this.rows * this.games }, async(__, at) => {
                const played = await this.pool.play<"fight">({
                    kind: "fight", weights, suite: 0, draw,
                    row: at % this.rows, game: Math.floor(at / this.rows),
                })
                return played && fitness(played)
            }))
        })
    }
}
