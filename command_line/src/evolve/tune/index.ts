import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { availableParallelism } from "node:os"
import { join } from "node:path"

import { DEFAULT_WEIGHTS, SIGNALS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Signal, Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"

import { integerOf, isSet, parseArgs, valueOf } from "../../sim/args"
import type { OptionSpec } from "../../sim/args"
import { UsageError } from "../../sim/errors"

import { FightPool } from "../FightPool"

import { playableRows, SIMPLE, tuningArena } from "./arena"
import { apart, midpoint, normalized, parentsOf } from "./champions"
import type { Champion } from "./champions"
import { compare, DEFAULTS_NAME, finalistsOf, meansOf, previousWeights, race } from "./racing"
import type { Race } from "./racing"
import { reportOf } from "./report"
import { MOST, screen, THRESHOLD } from "./screening"
import type { Screened, Start } from "./screening"
import { LAST_FIGHTS, search, startingState } from "./search"
import type { SearchState } from "./search"
import { validate } from "./verdict"

const STEPS = ["meet", "screen", "search", "final", "validate", "report"] as const

type Step = typeof STEPS[number]

/** The minutes each step takes when none are asked. */
const MINUTES: Readonly<Record<Step, number>> = {
    meet: 8, screen: 2, search: 8, final: 6, validate: 6, report: 1,
}

/** The name the weights halfway between champions run under. */
const MIX_NAME = "mélange"

/** The most milliseconds a job may take before it is given up. */
const TIME_LIMIT = 20_000

const OPTIONS: readonly OptionSpec[] = [
    { name: "dir" },
    { name: "minutes" },
    { name: "total" },
    { name: "champions" },
    { name: "start" },
    { name: "also" },
    { name: "only" },
    { name: "threshold" },
    { name: "last-fights" },
    { name: "previous" },
    { name: "seed" },
    { name: "jobs" },
    { name: "help", flag: true },
]

const HELP = `Usage : npm run cli -- tune <${STEPS.join("|")}> --dir <dossier> [options]
Règle les poids de la variante simple de funnel, par étapes lancées dans l'ordre.
  meet                des champions et leur mélange jouent les mêmes combats (--champions, --start)
  screen              quels poids changent assez de choix pour être cherchés
  search              la recherche ; la relancer la reprend
  final               les meilleurs poids trouvés se départagent
  validate            le champion contre celui à battre et les poids par défaut, sur des combats jamais vus
  report              les poids de la recherche, et ceux qui ont convergé vers 0 (à retirer, voir HEURISTICS.md)
  --dir <dossier>     où chaque étape écrit ce que la suivante lit
  --minutes N         durée de l'étape (${STEPS.map(step => `${step} ${MINUTES[step]}`).join(", ")})
  --champions <f>     meet, screen, final : des poids nommés [{name, weights}], le premier à battre
  --start <noms>      meet, screen : un champion, ou plusieurs joints par + pour partir de leur milieu
  --total N           search : minutes de toutes ses reprises, au fil desquelles les combats par candidat
                      augmentent (16)
  --last-fights N     search : combats par candidat à la fin de la recherche (${LAST_FIGHTS})
  --also <dossier>    final : une autre recherche dont les moyennes concourent aussi ; report : une autre recherche
                      (autre graine) qui doit confirmer les poids à retirer
  --only <signaux>    screen : les seuls poids regardés, séparés par des virgules (une recherche par lots)
  --threshold P       screen : le pourcentage de choix qu'un poids doit changer pour être cherché
                      (${100 * THRESHOLD}) ; 0 les cherche tous, dans la limite de ${MOST}
  --previous <f>      final : une recherche de « evolve » dont les poids concourent aussi
  --seed N            graine (1)
  --jobs N            threads (tous les cœurs)`

/** What a step wrote, read by a later one. */
function read<T>(dir: string, file: string, step: Step): T {
    const path = join(dir, file)
    if(!existsSync(path)) throw new UsageError(`« ${path} » manque : lancer d'abord « tune ${step} ».`)
    return JSON.parse(readFileSync(path, "utf8")) as T
}

/** The champions of a file, a weight it does not tell being the default one. */
function championsOf(file: string): Champion[] {
    if(!existsSync(file)) throw new UsageError(`--champions : « ${file} » manque.`)
    const found = JSON.parse(readFileSync(file, "utf8")) as Champion[]
    return found.map(({ name, weights }) => ({ name, weights: { ...DEFAULT_WEIGHTS, ...weights } }))
}

/** Where a tuning starts: the defaults, or the champions a start names, written the same way. */
function startOf(champions: readonly Champion[], start: string|undefined): Start {
    if(start === undefined) return { base: DEFAULT_WEIGHTS, parents: [], forced: [] }
    if(champions.length === 0) throw new UsageError("--start : --champions manque.")
    const parents = parentsOf(champions, start).map(each => normalized(each.weights))
    const forced = apart(champions.map(each => normalized(each.weights)))
    return { base: midpoint(parents), parents, forced }
}

/**
 * The signals a list names, none when there is no list.
 *
 * @throws {@link UsageError} When a name is not a signal.
 */
function signalsOf(list: string|undefined): Signal[]|null {
    if(list === undefined) return null
    return list.split(",").map(name => {
        const signal = SIGNALS.find(each => each === name.trim())
        if(!signal) throw new UsageError(`--only : « ${name.trim()} » n'est pas un signal (voir HEURISTICS.md).`)
        return signal
    })
}

/** The settings of a funnel AI of the simple variant with some weights, as `--ai` reads them. */
function aiOf(weights: Weights): string {
    const changed = SIGNALS.filter(signal => weights[signal] !== DEFAULT_WEIGHTS[signal])
    const settings = changed.map(signal => `weights.${signal}:${weights[signal].toFixed(3)}`)
    return `funnel(${[SIMPLE, ...settings].join(";")})`
}

/**
 * Run `tune` with its arguments: one step of the tuning of the weights of the simple funnel.
 *
 * @param write - What each line told is given to.
 * @throws {@link UsageError} When the command line is wrong, or a step is run before the one it reads.
 */
export async function tune(args: readonly string[], write: (line: string) => void): Promise<void> {
    const began = Date.now()
    const [first, ...rest] = args
    const step = STEPS.find(each => each === first)
    if(!step){
        if(first === undefined || first === "--help"){
            write(HELP)
            return
        }
        throw new UsageError(`tune : étape « ${first} » inconnue.\n${HELP}`)
    }
    const parsed = parseArgs(rest, OPTIONS)
    if(isSet(parsed, "help")){
        write(HELP)
        return
    }
    const dir = valueOf(parsed, "dir")
    if(dir === undefined) throw new UsageError(`--dir : dossier manquant.\n${HELP}`)
    const numberOf = (name: string, fallback: number, min: number) => {
        return integerOf(valueOf(parsed, name) ?? String(fallback), `--${name}`, min)
    }
    const minutes = numberOf("minutes", MINUTES[step], 1)
    const total = numberOf("total", 16, 1)
    const lastFights = numberOf("last-fights", LAST_FIGHTS, 2)
    const seed = numberOf("seed", 1, 0)
    const jobs = numberOf("jobs", availableParallelism(), 1)
    const deadline = began + minutes * 60_000
    mkdirSync(dir, { recursive: true })
    const save = (file: string, content: unknown) => {
        writeFileSync(join(dir, file), JSON.stringify(content, null, 1))
    }

    // THE REPORT PLAYS NOTHING //
    if(step === "report"){
        const second = valueOf(parsed, "also")
        const searches = [dir, ...second === undefined ? [] : [second]].map(each => {
            return read<SearchState>(each, "search.json", "search")
        })
        for(const line of reportOf(searches)) write(line)
        return
    }

    // WHAT THE STEP READS, BEFORE ANY THREAD STARTS //
    const championsFile = valueOf(parsed, "champions")
    const champions = championsFile === undefined ? [] : championsOf(championsFile)
    const start = startOf(champions, valueOf(parsed, "start"))
    if(step === "meet" && champions.length === 0) throw new UsageError("meet : --champions manque.")
    const screened = step === "search" ? read<Screened>(dir, "screen.json", "screen") : null
    const searched = step === "final" ? read<SearchState>(dir, "search.json", "search") : null
    const also = valueOf(parsed, "also")
    const other = searched && also !== undefined ? read<SearchState>(also, "search.json", "search") : null
    const raced = step === "validate" ? read<Race>(dir, "final.json", "final") : null
    const previous = valueOf(parsed, "previous")
    const found = previous === undefined ? [] : [{
        name: "recherche précédente",
        weights: previousWeights(
            JSON.parse(readFileSync(previous, "utf8")) as Parameters<typeof previousWeights>[0],
        ),
    }]

    const only = signalsOf(valueOf(parsed, "only"))
    const threshold = numberOf("threshold", 100 * THRESHOLD, 0) / 100
    const arena = tuningArena(seed)
    const rows = await playableRows(arena)
    const pool = new FightPool(arena, jobs, TIME_LIMIT)
    const table = { pool, rows }
    try {
        if(step === "meet"){
            const mixed = start.parents.length > 1 ? [{ name: MIX_NAME, weights: start.base }] : []
            save("meet.json", await compare(table, [...champions, ...mixed], deadline, write))
        }
        if(step === "screen") save("screen.json", await screen(table, start, write, only, threshold))
        if(screened){
            const file = join(dir, "search.json")
            const from = existsSync(file)
                ? read<SearchState>(dir, "search.json", "search")
                : startingState(screened.signals, screened.base, screened.parents)
            if(from.signals.join() !== screened.signals.join()){
                throw new UsageError("search.json ne cherche pas les poids de screen.json : changer de --dir.")
            }
            const budget = { deadline, total: total * 60, lastFights, seed }
            const state = await search(table, from, budget, each => save("search.json", each), write)
            write(`${state.generation} générations, ${(state.elapsed / 60).toFixed(1)} min de recherche`)
            write("poids : départ -> moyenne")
            state.signals.forEach((signal, at) => {
                write(`  ${signal} : ${state.base[signal].toFixed(2)} -> ${state.mean[at].toFixed(2)}`)
            })
        }
        if(searched){
            const defaults = { name: DEFAULTS_NAME, weights: DEFAULT_WEIGHTS }
            const finalists = finalistsOf([
                ...champions, defaults, ...meansOf(searched), ...other ? meansOf(other, " (bis)") : [], ...found,
            ])
            const reference = finalists[0].name
            const result = await race(table, finalists, reference, deadline, write)
            save("final.json", result)
            const { champion } = result
            write(champion ? `champion : ${champion.name}, à valider contre ${reference}\n`
                + `--ai "${aiOf(champion.weights)}"` : "aucun finaliste hors de la référence et des défauts")
        }
        if(raced){
            if(!raced.champion) throw new UsageError("final.json ne nomme aucun champion : rien à valider.")
            const { champion, reference } = raced
            write(`${champion.name} contre ${reference.name}`)
            const result = await validate(table, champion.weights, deadline, write, reference.weights)
            save("verdict.json", result)
            write(`--ai "${aiOf(champion.weights)}"`)
        }
    }
    finally {
        await pool.close()
    }
}
