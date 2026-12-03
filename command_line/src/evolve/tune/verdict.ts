import { DEFAULT_WEIGHTS, SIGNALS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

import type { Played } from "../game"
import { difference, measureOf } from "../measure"
import type { Difference } from "../measure"

import { battlesOf, NOTED, RANDOM_DUEL, SHARES } from "./arena"
import type { Table } from "./arena"

/** The battles of each suite played at once by each side. */
const BATCH = 500

/** The most a suite may lose, as a share of its battles, for weights to be adopted. */
const TOLERATED = 0.01

/** The share of the time of a validation kept for the check against `random`. */
const CHECK_SHARE = 0.17

/** What a champion won over other weights, in share of battles, and whether it is to be adopted. */
export interface Verdict {
    readonly overall: Difference
    readonly adopted: boolean
}

/**
 * Is a champion to be adopted: it surely wins over all the suites together, each weighing its share, and
 * loses no more than a little in any, the teams included.
 *
 * @param teams - What it won in the suites of a team, none for a verdict on the solo suites alone.
 */
export function verdictOf(
    monsters: Difference, duel: Difference, teams: readonly Difference[] = [],
): Verdict {
    const suites = [monsters, duel, ...teams]
    const shares = suites.map((_, at) => SHARES[at] ?? 1)
    const total = shares.reduce((sum, share) => sum + share, 0)
    const overall = {
        mean: suites.reduce((sum, { mean }, at) => sum + shares[at] * mean, 0) / total,
        margin: Math.sqrt(suites.reduce((sum, { margin }, at) => {
            return sum + (shares[at] * margin) ** 2
        }, 0)) / total,
    }
    const adopted = overall.mean - overall.margin > 0 && suites.every(({ mean }) => mean >= -TOLERATED)
    return { overall, adopted }
}

/** The battles two sets of weights both played in a suite: 1 for each won before it timed out. */
interface Pairs {
    readonly before: Played[]
    readonly after: Played[]
    readonly wins: Difference
}

function pairsOf(before: readonly (Played|null)[], after: readonly (Played|null)[]): Pairs {
    // A BATTLE GIVEN UP BY ONE IS LEFT OUT FOR BOTH //
    const kept = before.map((_, at) => before[at] !== null && after[at] !== null)
    const [first, second] = [before, after].map(battles => battles.filter((_, at) => kept[at]) as Played[])
    const won = (battles: readonly Played[]) => {
        return battles.map(each => each.outcome === "win" && !each.soft ? 1 : 0 as number)
    }
    return { before: first, after: second, wins: difference(won(first), won(second)) }
}

/** What a champion won over some weights, suite by suite. */
export interface Against extends Verdict {
    readonly monsters: Difference
    readonly duel: Difference
    readonly teamMonsters: Difference
    readonly teamDuel: Difference
    readonly random: Difference
}

/** What a validation found: over the reference, and over the defaults when they are not the reference. */
export interface Validation extends Against {
    readonly defaults: Against|null
}

/**
 * Play the champion, the weights it has to beat and the defaults on battles never drawn before, and tell what
 * the champion wins; then check them against `random`.
 *
 * @param deadline - When the validation must have ended, as `Date.now` counts.
 * @param reference - The weights it has to beat to be adopted, the defaults when not told.
 */
export async function validate(
    table: Table, champion: Weights, deadline: number, write: (line: string) => void,
    reference: Weights = DEFAULT_WEIGHTS,
): Promise<Validation> {
    const alone = SIGNALS.every(signal => reference[signal] === DEFAULT_WEIGHTS[signal])
    const others = alone ? [reference] : [reference, DEFAULT_WEIGHTS]
    const sides = [champion, ...others]

    /** The battles of some suites by every side, batches played until the time is up, one at least. */
    const played = async(suites: readonly number[], until: number): Promise<(Played|null)[][][]> => {
        const battles = sides.map(() => suites.map((): (Played|null)[] => []))
        let took = 0
        for(let batch = 0; batch === 0 || Date.now() + took < until; batch++){
            const started = Date.now()
            await Promise.all(sides.flatMap((weights, side) => suites.map(async(suite, at) => {
                const start = batch * BATCH
                battles[side][at].push(...await battlesOf(table, weights, suite, "verdict", start, BATCH))
            })))
            took = Date.now() - started
        }
        return battles
    }

    const percent = (share: number) => `${(100 * share).toFixed(1)} %`
    const points = ({ mean, margin }: Difference) => {
        return `${mean < 0 ? "" : "+"}${(100 * mean).toFixed(2)} ±${(100 * margin).toFixed(2)} points`
    }
    const tell = (name: string, { before, after, wins }: Pairs) => {
        const [old, found] = [before, after].map(measureOf)
        write(`${name} (${before.length} combats) : vraies victoires ${percent(old.wins)} -> `
            + `${percent(found.wins)}, écart ${points(wins)} ; winrate ${percent(old.winrate)} -> `
            + percent(found.winrate))
    }

    const checked = (deadline - Date.now()) * CHECK_SHARE
    const noted = await played(NOTED, deadline - checked)
    const random = await played([RANDOM_DUEL], deadline)

    const found = others.map((_, at): Against => {
        const name = at === 0 && !alone ? "contre la référence" : "contre les défauts"
        const [monsters, duel, teamMonsters, teamDuel] = NOTED.map((_, suite) => {
            return pairsOf(noted[at + 1][suite], noted[0][suite])
        })
        const check = pairsOf(random[at + 1][0], random[0][0])
        tell(`monstres, ${name}`, monsters)
        tell(`duel contre le funnel aux défauts, ${name}`, duel)
        tell(`équipe contre monstres, ${name}`, teamMonsters)
        tell(`duel d'équipe contre le funnel aux défauts, ${name}`, teamDuel)
        tell(`contrôle, duel contre random, ${name}`, check)
        const verdict = verdictOf(monsters.wins, duel.wins, [teamMonsters.wins, teamDuel.wins])
        write(`global ${name} : ${points(verdict.overall)} -> ${verdict.adopted ? "ADOPTÉ" : "REFUSÉ"}`)
        return {
            ...verdict, monsters: monsters.wins, duel: duel.wins, teamMonsters: teamMonsters.wins,
            teamDuel: teamDuel.wins, random: check.wins,
        }
    })
    return { ...found[0], defaults: found[1] ?? null }
}
