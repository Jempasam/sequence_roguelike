import type { Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

import { planOf } from "../../sim/options"

import type { FightPool } from "../FightPool"
import { fitness } from "../fitness"
import type { Arena, Played, Suite } from "../game"
import { rankingOf } from "../Scoring"
import type { Ranking } from "../Scoring"

/** The funnel tuned: it looks at few chains and chooses by its heuristics alone, without playing a battle. */
export const SIMPLE = "nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start"

/** The suites of a tuning, by their places in its arena: those the search plays, then the check. */
export const MONSTERS = 0
export const DUEL = 1
export const RANDOM_DUEL = 2
export const TEAM_MONSTERS = 3
export const TEAM_DUEL = 4

/** The suites a candidate is noted on, the solo ones and then those of a team. */
export const NOTED = [MONSTERS, DUEL, TEAM_MONSTERS, TEAM_DUEL] as const

/**
 * How much each noted suite weighs in a note, by its place among {@link NOTED}: the teams, where the allies
 * are the weights to learn, a minority of it.
 */
export const SHARES: readonly number[] = [3, 3, 1, 1]

/** The kit whose mirror never ends, left out of the duels. */
const HANGING = "Médecin de la peste"

/** Each kit alone against an early fight of one of the biomes. */
const AGAINST_MONSTERS = "{kits}/random:[fight:cave,fight:forest,fight:mine,fight:hell]"

/** Each kit against itself. */
const MIRROR = "{set:k:kits}/get:k"

/** Each kit and a kit drawn at random, against an early fight of one of the biomes. */
const TEAM_AGAINST_MONSTERS = "{kits}+random:kits/random:[fight:cave,fight:forest,fight:mine,fight:hell]"

/** Each kit and a kit drawn at random, against two kits drawn at random. */
const TEAM_AGAINST_KITS = "{kits}+random:kits/random:kits+random:kits"

/**
 * The arena of a tuning: each kit alone against monsters, against the default funnel, and against `random`,
 * then with an ally against monsters and against two kits led by the default funnel.
 */
export function tuningArena(seed: number): Arena {
    const suite = (match: string, rival: Suite["rival"]): Suite => ({
        args: ["--match", match, "--soft-win", "--max-rounds", "30", "--seed", String(seed)], rival,
    })
    return {
        suites: [
            suite(AGAINST_MONSTERS, null), suite(MIRROR, "defaults"), suite(MIRROR, "random"),
            suite(TEAM_AGAINST_MONSTERS, null), suite(TEAM_AGAINST_KITS, "defaults"),
        ],
        funnel: SIMPLE,
    }
}

/** The threads of a tuning and the rows each suite plays. */
export interface Table {
    readonly pool: FightPool
    readonly rows: readonly (readonly number[])[]
}

/** The rows each suite of an arena plays, all of its command line but those that never end. */
export async function playableRows({ suites }: Arena): Promise<number[][]> {
    const plans = await Promise.all(suites.map(suite => planOf(suite.args)))
    return plans.map((plan, suite) => {
        const rows = plan.rows.map((_, at) => at)
        if(suite !== DUEL && suite !== RANDOM_DUEL) return rows
        return rows.filter(at => !plan.rows[at].label.includes(HANGING))
    })
}

/**
 * Some battles of a suite, from the `start`th of a draw, the rows taken in turn: the same battles for any
 * weights, a battle given up being none.
 */
export function battlesOf(
    { pool, rows }: Table, weights: Weights, suite: number, draw: string, start: number, count: number,
): Promise<(Played|null)[]> {
    const played = rows[suite]
    return Promise.all(Array.from({ length: count }, (_, at) => {
        const index = start + at
        return pool.play<"fight">({
            kind: "fight", weights, suite, draw,
            row: played[index % played.length], game: Math.floor(index / played.length),
        })
    }))
}

/**
 * The note of each candidate over several suites, the mean of its mean note in each, each suite weighing its
 * share: a battle given up by any candidate is left out for all.
 *
 * @param battles - For each candidate, for each suite, its battles.
 * @param shares - How much each suite weighs, as much for each when not told.
 */
export function combinedRanking(
    battles: readonly (readonly (readonly (Played|null)[])[])[], shares?: readonly number[],
): Ranking {
    const suites = battles[0]?.length ?? 0
    const rankings = Array.from({ length: suites }, (_, suite) => {
        return rankingOf(battles.map(each => each[suite].map(played => played && fitness(played))))
    })
    const weights = rankings.map((_, suite) => shares?.[suite] ?? 1)
    const total = Math.max(Number.EPSILON, weights.reduce((sum, weight) => sum + weight, 0))
    const scores = battles.map((_, candidate) => {
        const sum = rankings.reduce((found, ranking, suite) => {
            return found + weights[suite] * ranking.scores[candidate]
        }, 0)
        return sum / total
    })
    return { scores, left: rankings.reduce((sum, ranking) => sum + ranking.left, 0) }
}
