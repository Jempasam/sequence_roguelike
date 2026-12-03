import { DEFAULT_WEIGHTS, SIGNALS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Signal, Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

import type { Played } from "../game"
import { measureOf } from "../measure"

import { battlesOf, combinedRanking, DUEL, MONSTERS, NOTED, SHARES, TEAM_DUEL, TEAM_MONSTERS } from "./arena"
import type { Table } from "./arena"
import type { Champion } from "./champions"
import { weightsOf } from "./search"
import type { SearchState } from "./search"

/** The battles of each suite played at once by every finalist still running. */
const BATCH = 500

/** The most batches of a round of a race, when the time allows them. */
const BATCHES = [20, 60] as const

/** The share of the time of a race its first round may take. */
const FIRST_SHARE = 0.45

/** How many challengers go to the second round. */
const KEPT = 2

export const DEFAULTS_NAME = "défauts"

/** The mean of some sets of values, place by place. */
export function averaged(sets: readonly (readonly number[])[]): number[] {
    return sets[0].map((_, at) => sets.reduce((sum, each) => sum + each[at], 0) / sets.length)
}

/**
 * The weights an `evolve` search found, from what its file keeps. It weighed the cost of both levels as one,
 * so what it found for the cost counts for both.
 */
export function previousWeights(state: { signals: readonly string[], mean: readonly number[] }): Weights {
    const found: Partial<Record<Signal, number>> = {}
    state.signals.forEach((name, at) => {
        const signal = SIGNALS.find(each => each === name)
        if(!signal) return
        found[signal] = state.mean[at]
        if(signal === "cardSpent") found.roughCardSpent = state.mean[at]
        if(signal === "usableUsed") found.roughUsableUsed = state.mean[at]
    })
    return { ...DEFAULT_WEIGHTS, ...found }
}

/**
 * What a search ends with and its last means smoothed, none before its first generation.
 *
 * @param suffix - What follows their names, to tell searches apart.
 */
export function meansOf(state: SearchState, suffix: string = ""): Champion[] {
    const { means } = state
    if(means.length === 0) return []
    const found = (name: string, values: readonly number[]): Champion => {
        return { name: `${name}${suffix}`, weights: weightsOf(state.signals, values, state.base) }
    }
    return [
        found("dernière moyenne", state.mean),
        found("5 dernières moyennes", averaged(means.slice(-5))),
        found("20 dernières moyennes", averaged(means.slice(-20))),
        found("seconde moitié", averaged(means.slice(Math.floor(means.length / 2)))),
    ]
}

/** Are some weights the default ones? */
function isDefault(weights: Weights): boolean {
    return SIGNALS.every(signal => weights[signal] === DEFAULT_WEIGHTS[signal])
}

/** The finalists running, the same weights once, under their first name. */
export function finalistsOf(running: readonly Champion[]): Champion[] {
    const seen = new Set<string>()
    return running.filter(each => {
        const key = SIGNALS.map(signal => each.weights[signal]).join()
        if(seen.has(key)) return false
        seen.add(key)
        return true
    })
}

/** How a finalist did on all the battles it played. */
export interface Standing extends Champion {
    readonly note: number

    /** The share of the battles of each noted suite won before they timed out. */
    readonly monsters: number
    readonly duel: number
    readonly teamMonsters: number
    readonly teamDuel: number
    readonly battles: number
}

/** A finalist and the battles of each noted suite it played so far. */
interface Runner {
    readonly finalist: Champion
    readonly battles: (Played|null)[][]
}

/** The share of the battles of a noted suite won before they timed out, among the battles of a runner. */
function wonIn(battles: readonly (readonly (Played|null)[])[], suite: typeof NOTED[number]): number {
    return measureOf(battles[NOTED.indexOf(suite)]).wins
}

function runnersOf(finalists: readonly Champion[]): Runner[] {
    return finalists.map(finalist => ({ finalist, battles: NOTED.map(() => []) }))
}

/** The runners, the best first, noted on the battles all of them played. */
function ranked(runners: readonly Runner[]): Standing[] {
    const shared = NOTED.map((_, suite) => Math.min(...runners.map(each => each.battles[suite].length)))
    const { scores } = combinedRanking(runners.map(each => {
        return each.battles.map((battles, suite) => battles.slice(0, shared[suite]))
    }), SHARES)
    return runners
        .map(({ finalist, battles }, at) => ({
            ...finalist,
            note: scores[at],
            monsters: wonIn(battles, MONSTERS),
            duel: wonIn(battles, DUEL),
            teamMonsters: wonIn(battles, TEAM_MONSTERS),
            teamDuel: wonIn(battles, TEAM_DUEL),
            battles: battles.reduce((sum, each) => sum + each.length, 0),
        }))
        .sort((first, second) => second.note - first.note)
}

/** What a round of battles is: the battles drawn, how many at most, and when it ends. */
interface Round {
    readonly draw: string
    readonly batches: number

    /** When the round must have ended, as `Date.now` counts: one batch is played whatever the time. */
    readonly until: number
}

/** Play batches of battles by some runners, as many as asked and as the time leaves, and rank them. */
async function round(
    table: Table, running: readonly Runner[], { draw, batches, until }: Round, write: (line: string) => void,
): Promise<Standing[]> {
    let took = 0
    for(let batch = 0; batch < batches; batch++){
        if(batch > 0 && Date.now() + took >= until) break
        const started = Date.now()
        await Promise.all(running.flatMap(({ finalist, battles }) => NOTED.map(async(suite, at) => {
            const start = battles[at].length
            battles[at].push(...await battlesOf(table, finalist.weights, suite, draw, start, BATCH))
        })))
        took = Date.now() - started
    }
    const percent = (share: number) => `${(100 * share).toFixed(1)} %`
    const standings = ranked(running)
    for(const { name, note, monsters, duel, teamMonsters, teamDuel, battles } of standings){
        write(`  ${name} : note ${note.toFixed(3)}, vraies victoires monstres ${percent(monsters)}, `
            + `duel ${percent(duel)}, équipe contre monstres ${percent(teamMonsters)}, `
            + `duel d'équipe ${percent(teamDuel)}, ${battles} combats`)
    }
    return standings
}

/**
 * Play some weights on the same battles until the time is up, the best first.
 *
 * @param deadline - When they must have ended, as `Date.now` counts.
 */
export function compare(
    table: Table, champions: readonly Champion[], deadline: number, write: (line: string) => void,
): Promise<Standing[]> {
    const played = { draw: "meet", batches: BATCHES[1], until: deadline }
    return round(table, runnersOf(champions), played, write)
}

/** What a race ends with. */
export interface Race {
    /** The best finalist that is neither the reference nor the defaults, none when there is no other. */
    readonly champion: Standing|null

    /** The weights the champion has to beat. */
    readonly reference: Champion
    readonly standings: readonly Standing[]
}

/**
 * Play all the finalists on the same battles, then the best challengers again with the reference and the
 * defaults, and name the best challenger.
 *
 * @param reference - The name of the finalist to beat, one of them.
 * @param deadline - When the race must have ended, as `Date.now` counts.
 */
export async function race(
    table: Table, finalists: readonly Champion[], reference: string, deadline: number,
    write: (line: string) => void,
): Promise<Race> {
    const runners = runnersOf(finalists)
    const held = finalists.find(each => each.name === reference)
    if(!held) throw new Error(`No finalist is named ${reference}.`)
    const challenges = ({ name, weights }: Champion) => name !== reference && !isDefault(weights)

    write(`tour 1 : ${runners.length} finalistes`)
    const until = Date.now() + (deadline - Date.now()) * FIRST_SHARE
    const first = await round(table, runners, { draw: "final", batches: BATCHES[0], until }, write)
    const kept = first.filter(challenges).slice(0, KEPT).map(each => each.name)
    const left = runners.filter(({ finalist }) => !challenges(finalist) || kept.includes(finalist.name))
    write(`tour 2 : ${left.map(each => each.finalist.name).join(", ")}`)
    const standings = await round(
        table, left, { draw: "final", batches: BATCHES[1], until: deadline }, write,
    )
    return { champion: standings.find(challenges) ?? null, reference: held, standings }
}
