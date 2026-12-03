import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { availableParallelism } from "node:os"

import { DEFAULT_WEIGHTS, SIGNALS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Signal, Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import type { ScoreWeights } from "@game/core-src/games/mecard/sim/evaluation/score"

import { integerOf, isSet, parseArgs, valueOf } from "../sim/args"
import type { OptionSpec, ParsedArgs } from "../sim/args"
import { UsageError } from "../sim/errors"
import { planOf } from "../sim/options"

import { candidates, selected } from "./evolution"
import type { Distribution, Selection } from "./evolution"
import { FightPool } from "./FightPool"
import { fitness } from "./fitness"
import type { Arena, Played } from "./game"
import { difference, measureOf } from "./measure"
import { rankingOf } from "./Scoring"
import type { Scoring } from "./Scoring"
import { FightScoring } from "./subs/FightScoring"
import { SituationScoring } from "./subs/SituationScoring"

export { candidates, mirrored, rankWeights, recombined, selected } from "./evolution"
export type { Distribution, Recombination, Scored, Selection } from "./evolution"
export { combinedRanking } from "./tune/arena"
export { apart, midpoint, normalized, parentsOf } from "./tune/champions"
export type { Champion } from "./tune/champions"
export { averaged, finalistsOf, meansOf, previousWeights } from "./tune/racing"
export { linesOf, reportOf, retired } from "./tune/report"
export { changedShare, learnable, triedValues } from "./tune/screening"
export { fightsAt, startingState, weightsOf } from "./tune/search"
export type { SearchState } from "./tune/search"
export { verdictOf } from "./tune/verdict"
export { DAMAGE_BONUS, fitness } from "./fitness"
export type { Arena, Job, Played } from "./game"
export { difference, measureOf } from "./measure"
export type { Difference, Measure } from "./measure"
export { rankingOf } from "./Scoring"
export type { Ranking, Scoring, Trial } from "./Scoring"
export { playSegment } from "./segment"

const OPTIONS: readonly OptionSpec[] = [
    { name: "state" },
    { name: "generations" },
    { name: "minutes" },
    { name: "population" },
    { name: "elites" },
    { name: "rounds" },
    { name: "situations" },
    { name: "own-life" },
    { name: "win" },
    { name: "signals" },
    { name: "validation" },
    { name: "match" },
    { name: "funnel" },
    { name: "seed" },
    { name: "jobs" },
    { name: "help", flag: true },
]

/** Each kit alone against an early fight of one of the biomes. */
const MATCH = "{kits}/random:[fight:cave,fight:forest,fight:mine,fight:hell]"

/** A funnel that looks at few chains and chooses by its heuristics alone, without playing a battle. */
const FUNNEL = "nbChainIsValid:30;nbChainCanBeGood:10;nbChainSeemsGood:1;nbChainIsGood:1;positions:start"

/** The weights searched when none are asked: what to hit, to guard, to stand and to waste. */
const MAIN: readonly Signal[] = [
    "foeDamage", "foeKill", "earlyDamage", "incomingDamage", "endDistance", "endFacing", "wastedBlow",
    "cardSpent",
]

const SELECTION = { floor: 0.05, rate: 0.7 }

/**
 * How the judge of a situation weighs by default: our hearts half as much as those of the foes, so that
 * trading blows pays and staying away does not, and a win little enough not to hide everything else.
 */
const SCORE: ScoreWeights = { ownLife: 0.5, win: 5 }

/** The most milliseconds a job may take before it is given up. */
const TIME_LIMIT = 10_000

const HELP = `Usage : npm run cli -- evolve --state <fichier> [options]
Cherche les poids de funnel par sélection naturelle.
  --state <fichier>   où la recherche est gardée après chaque génération ; la relancer la reprend
  --generations N     nombre de générations à atteindre (20)
  --minutes N         ne plus commencer de génération qui dépasserait ce temps (sans limite)
  --population N      jeux de poids essayés par génération, la moyenne comprise (16)
  --elites N          meilleurs jeux qui donnent la génération suivante (4)
  --rounds N          rounds joués depuis chaque situation (3) ; 0 : des combats entiers
  --situations N      situations, ou combats entiers, par jeu de poids (270)
  --own-life X        situations : ce que vaut un cœur du héros, un cœur adverse valant 1 (${SCORE.ownLife})
  --win X             situations : ce qu'ajoute une victoire et retire une défaite (${SCORE.win})
  --signals a+b       poids cherchés (${MAIN.join("+")})
  --validation N      à la fin, combats entiers jamais vus par ligne, poids trouvés contre actuels (100, 0 : aucun)
  --match "A/B"       les combats, comme pour sim, un héros en premier (défaut : ${MATCH})
  --funnel "réglages" le funnel dont les poids sont cherchés (défaut : ${FUNNEL})
  --seed N            graine (1)
  --jobs N            threads (tous les cœurs)`

/** A search as its file keeps it. */
interface State extends Distribution {
    readonly signals: readonly Signal[]
    readonly rounds: number
    readonly score: ScoreWeights
    readonly generation: number

    /** The note of the mean as each generation started, each on its own battles. */
    readonly history: readonly number[]
}

/** What a search is of: the weights it looks for, and how it notes them. */
type Subject = Pick<State, "signals"|"rounds"|"score">

/** The search of a file, or a new one around the default weights. */
function stateOf(file: string, subject: Subject): State {
    const { signals } = subject
    if(!existsSync(file)){
        const mean = signals.map(signal => DEFAULT_WEIGHTS[signal])
        const spread = mean.map(value => Math.max(0.3, Math.abs(value) * 0.7))
        return { ...subject, generation: 0, mean, spread, history: [] }
    }
    const state = JSON.parse(readFileSync(file, "utf8")) as State
    const told = ({ signals: names, rounds, score }: Subject) => {
        return `${names?.join()} ${rounds} ${score?.ownLife} ${score?.win}`
    }
    if(told(state) !== told(subject)){
        throw new UsageError(
            `--state : « ${file} » ne cherche pas les mêmes poids, ou ne note pas de la même façon. `
            + "Donner un autre fichier.",
        )
    }
    return state
}

function signalsOf(text: string|undefined): readonly Signal[] {
    if(text === undefined) return MAIN
    return text.split("+").map(name => {
        const signal = SIGNALS.find(each => each === name.trim())
        if(signal === undefined) throw new UsageError(`--signals : « ${name} » inconnu : ${SIGNALS.join(", ")}.`)
        return signal
    })
}

function percent(share: number): string {
    return `${(100 * share).toFixed(1)} %`
}

function signed(value: number, digits = 1): string {
    return `${value < 0 ? "" : "+"}${value.toFixed(digits)}`
}

function numberOf(parsed: ParsedArgs, name: string, fallback: number, min: number): number {
    return integerOf(valueOf(parsed, name) ?? String(fallback), `--${name}`, min)
}

/** A number from 0, whole or not, for an option. */
function amountOf(parsed: ParsedArgs, name: string, fallback: number): number {
    const text = valueOf(parsed, name)
    if(text === undefined) return fallback
    const amount = Number(text)
    if(text.trim() === "" || !Number.isFinite(amount) || amount < 0){
        throw new UsageError(`--${name} : nombre positif attendu, reçu « ${text} ».`)
    }
    return amount
}

/**
 * Run `evolve` with its arguments: search the weights of a funnel AI by natural selection, telling each
 * generation as it ends, then compare what it found to the default weights on whole battles it never saw.
 *
 * @param write - What each line told is given to.
 * @throws {@link UsageError} When the command line is wrong.
 */
export async function evolve(args: readonly string[], write: (line: string) => void): Promise<void> {
    const parsed = parseArgs(args, OPTIONS)
    if(isSet(parsed, "help")){
        write(HELP)
        return
    }
    const file = valueOf(parsed, "state")
    if(file === undefined) throw new UsageError(`--state : fichier manquant.\n${HELP}`)
    const generations = numberOf(parsed, "generations", 20, 0)
    const minutes = isSet(parsed, "minutes") ? numberOf(parsed, "minutes", 0, 1) : Infinity
    const population = numberOf(parsed, "population", 16, 2)
    const elites = numberOf(parsed, "elites", 4, 1)
    const rounds = numberOf(parsed, "rounds", 3, 0)
    const situations = numberOf(parsed, "situations", 270, 1)
    const validation = numberOf(parsed, "validation", 100, 0)
    const seed = numberOf(parsed, "seed", 1, 0)
    const jobs = numberOf(parsed, "jobs", availableParallelism(), 1)
    const signals = signalsOf(valueOf(parsed, "signals"))
    const score: ScoreWeights = {
        ownLife: amountOf(parsed, "own-life", SCORE.ownLife), win: amountOf(parsed, "win", SCORE.win),
    }
    const described = [
        "--match", valueOf(parsed, "match") ?? MATCH,
        "--soft-win", "--max-rounds", "30", "--seed", String(seed),
    ]
    const arena: Arena = {
        suites: [{ args: described, rival: null }],
        funnel: valueOf(parsed, "funnel") ?? FUNNEL,
    }
    const rows = (await planOf(described)).rows.length
    const selection: Selection = { ...SELECTION, elites }
    let state = stateOf(file, { signals, rounds, score })
    const pool = new FightPool(arena, jobs, TIME_LIMIT)
    const scoring: Scoring = rounds === 0
        ? new FightScoring(pool, rows, Math.max(1, Math.round(situations / rows)))
        : new SituationScoring(pool, rows, situations, rounds, score)

    /** The default weights, those searched replaced by some values. */
    const weightsOf = (values: readonly number[]): Weights => {
        const found = Object.fromEntries(signals.map((signal, at) => [signal, values[at]]))
        return { ...DEFAULT_WEIGHTS, ...found }
    }

    /** Play whole battles with some weights, in an order that is the same for any weights. */
    const battlesOf = (weights: Weights, draw: string, games: number): Promise<(Played|null)[]> => {
        return Promise.all(Array.from({ length: rows * games }, (_, at) => {
            return pool.play<"fight">({
                kind: "fight", weights, suite: 0, draw, row: at % rows, game: Math.floor(at / rows),
            })
        }))
    }

    try {
        write(`${signals.length} poids cherchés, ${population} jeux par génération, `
            + `${scoring.told} par jeu, ${jobs} threads.`)
        const began = Date.now()
        let last = 0
        while(state.generation < generations && Date.now() - began + last <= minutes * 60_000){
            const started = Date.now()
            const number = state.generation + 1
            const rng = new Rng(seed + number * 1_000_003)
            const drawn = candidates(state, population, rng)
            const trial = await scoring.prepare(weightsOf(state.mean), number)
            const notes = await Promise.all(drawn.map(values => trial(weightsOf(values))))
            const { scores, left } = rankingOf(notes)
            const scored = drawn.map((values, at) => ({ values, score: scores[at] }))
            const next = selected(state, scored, selection)
            state = { ...state, ...next, generation: number, history: [...state.history, scores[0]] }
            writeFileSync(file, JSON.stringify(state, null, 1))

            const average = scores.reduce((sum, score) => sum + score, 0) / scores.length
            last = Date.now() - started
            write(`génération ${number} : moyenne ${scores[0].toFixed(3)}, `
                + `meilleur ${Math.max(...scores).toFixed(3)}, population ${average.toFixed(3)}, `
                + `${left} abandon(s), ${(last / 1000).toFixed(0)} s`)
        }

        const found = weightsOf(state.mean)
        if(validation > 0){
            write(`validation : ${rows * validation} combats entiers jamais vus, les mêmes pour les deux.`)
            const [before, after] = await Promise.all([DEFAULT_WEIGHTS, found].map(weights => {
                return battlesOf(weights, "validation", validation)
            }))
            // A BATTLE GIVEN UP BY ONE IS LEFT OUT FOR BOTH //
            const kept = before.map((each, at) => each !== null && after[at] !== null)
            const pairs = [before, after].map(battles => battles.filter((_, at) => kept[at]) as Played[])
            for(const [at, name] of ["actuels", "trouvés"].entries()){
                const { winrate, wins, score } = measureOf(pairs[at])
                write(`poids ${name} : victoires ${percent(winrate)} (sans départage ${percent(wins)}), `
                    + `note ${score.toFixed(3)}`)
            }
            const [first, second] = pairs.map(battles => {
                return battles.map(each => each.outcome === "win" && !each.soft ? 1 : 0)
            })
            const wins = difference(first, second)
            const gains = difference(pairs[0].map(fitness), pairs[1].map(fitness))
            write(`écart : ${signed(100 * wins.mean)} ±${(100 * wins.margin).toFixed(1)} points de victoires `
                + `sans départage, note ${signed(gains.mean, 3)} ±${gains.margin.toFixed(3)}, `
                + `${kept.filter(each => !each).length} abandon(s)`)
        }

        write("signal : actuel -> trouvé")
        for(const signal of signals){
            write(`  ${signal} : ${DEFAULT_WEIGHTS[signal]} -> ${found[signal].toFixed(2)}`)
        }
        const settings = signals.map(signal => `weights.${signal}:${found[signal].toFixed(3)}`)
        write(`--ai "funnel(${[arena.funnel, ...settings].join(";")})"`)
    }
    finally {
        await pool.close()
    }
}
