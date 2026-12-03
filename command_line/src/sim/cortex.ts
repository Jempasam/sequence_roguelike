import { appendFileSync, readFileSync } from "node:fs"
import { threadId } from "node:worker_threads"

import { CortexAi } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexAi"
import { CORTEX_DEFAULTS } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexParameters"
import type { CortexParameters } from "@game/core-src/games/mecard/sim/ai/subs/cortex/CortexParameters"
import { CortexNetwork } from "@game/core-src/games/mecard/sim/ai/subs/cortex/Network"
import { recordOf } from "@game/core-src/games/mecard/sim/ai/subs/cortex/record"
import { RecordWriter } from "@game/core-src/games/mecard/sim/ai/subs/cortex/recordBytes"
import { randomWeights, readWeights } from "@game/core-src/games/mecard/sim/ai/subs/cortex/weights"
import type { UnitController } from "@game/core-src/games/mecard/sim/ai/UnitController"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"

import { UsageError } from "./errors"

/** What is written between the parentheses of `cortex(…)`. */
export interface CortexSettings {
    /** The file of the weights, none for a network never trained. */
    readonly weights: string|null

    /** The file the decisions are written down in, none to write nothing. */
    readonly record: string|null

    readonly parameters: CortexParameters
}

type Writable<T> = { -readonly [K in keyof T]: T[K] }

const NUMBERS: Readonly<Record<string, { key: "rows"|"candidates"|"finalists"|"explored", least: number }>> = {
    rows: { key: "rows", least: 1 },
    candidates: { key: "candidates", least: 1 },
    finalists: { key: "finalists", least: 1 },
    explored: { key: "explored", least: 0 },
}

/**
 * Read the settings of a cortex AI, `nom:valeur;…`.
 *
 * @throws {@link UsageError} On a setting that does not exist or a value out of bounds.
 */
export function cortexSettings(text: string, option: string): CortexSettings {
    let weights: string|null = null
    let record: string|null = null
    const parameters: Writable<CortexParameters> = { ...CORTEX_DEFAULTS }
    for(const part of text.split(";").map(each => each.trim()).filter(each => each !== "")){
        const colon = part.indexOf(":")
        const name = part.slice(0, Math.max(0, colon))
        const value = part.slice(colon + 1)
        if(name === "weights" && value !== "") weights = value
        else if(name === "record" && value !== "") record = value
        else if(Object.hasOwn(NUMBERS, name)){
            const { key, least } = NUMBERS[name]
            const number = Number(value)
            if(value === "" || !Number.isInteger(number) || number < least){
                throw new UsageError(`${option} : cortex(${name}:…) attend un entier d'au moins ${least}, pas « ${value} ».`)
            }
            parameters[key] = number
        }
        else {
            const known = ["weights", "record", ...Object.keys(NUMBERS)].join(", ")
            throw new UsageError(`${option} : réglage de cortex invalide « ${part} ». Réglages : ${known}, écrits nom:valeur.`)
        }
    }
    return { weights, record, parameters }
}

/** The networks read, one for each file, so the cards are encoded once. */
const NETWORKS = new Map<string, CortexNetwork>()

/** The seed of the network never trained. */
const UNTRAINED_SEED = 1

/** @throws {@link UsageError} When the file cannot be read as the weights of a cortex. */
export function cortexNetwork(path: string|null, option: string): CortexNetwork {
    const known = NETWORKS.get(path ?? "")
    if(known) return known
    let network: CortexNetwork
    try {
        const weights = path === null
            ? randomWeights(new Rng(UNTRAINED_SEED))
            : readWeights(JSON.parse(readFileSync(path, "utf8")))
        network = new CortexNetwork(weights)
    }
    catch(error){
        const reason = error instanceof Error ? error.message : String(error)
        throw new UsageError(`${option} : poids de cortex illisibles « ${path} » : ${reason}`)
    }
    NETWORKS.set(path ?? "", network)
    return network
}

/** How many AIs wrote down their decisions in this thread: each plays one battle. */
let recorders = 0

/** The writer of each file, which the AIs recording in it share, so each card is told once. */
const WRITERS = new Map<string, RecordWriter>()

function writerOf(path: string): RecordWriter {
    const writer = WRITERS.get(path) ?? new RecordWriter()
    WRITERS.set(path, writer)
    return writer
}

/**
 * What makes the cortex AI of a battle from its settings. Each thread writes its records in its own file,
 * the one given followed by its number past the main thread.
 *
 * @throws {@link UsageError} On bad settings or weights that cannot be read.
 */
export function cortexMaker(text: string, usables: boolean, option: string): (rng: Rng) => UnitController {
    const { weights, record, parameters } = cortexSettings(text, option)
    const network = cortexNetwork(weights, option)
    return rng => {
        const ai = new CortexAi(rng, network, usables, parameters)
        if(record !== null){
            const battle = `${process.pid}-${threadId}-${++recorders}`
            const path = threadId === 0 ? record : `${record}.${threadId}`
            const writer = writerOf(path)
            ai.evaluated.add(trials => appendFileSync(path, writer.block(recordOf(battle, trials))))
        }
        return ai
    }
}
