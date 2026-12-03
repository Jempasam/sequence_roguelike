import { readFileSync, writeFileSync } from "node:fs"

import type { CortexRecord } from "@game/core-src/games/mecard/sim/ai/subs/cortex/record"
import { readRecords } from "@game/core-src/games/mecard/sim/ai/subs/cortex/recordBytes"
import {
    CortexTrainer, splitRecords, teaches, TRAINER_DEFAULTS,
} from "@game/core-src/games/mecard/sim/ai/subs/cortex/Trainer"
import type { Measure } from "@game/core-src/games/mecard/sim/ai/subs/cortex/Trainer"
import { randomWeights, readWeights } from "@game/core-src/games/mecard/sim/ai/subs/cortex/weights"
import type { CortexWeights } from "@game/core-src/games/mecard/sim/ai/subs/cortex/weights"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"

import { UsageError } from "./sim"

const HELP = `Usage : npm run cli -- train <données.ctx>… --out <poids.json> [options]
Apprend au réseau de cortex à classer les chaînes, à partir des décisions écrites par cortex(record:…).
  --out <fichier>       où les poids sont écrits : ceux du meilleur point de vérification
  --weights <fichier>   les poids de départ, pour reprendre un entraînement (défaut : au hasard)
  --seconds <n>         durée de l'apprentissage, mesures non comptées (10)
  --every <n>           secondes d'apprentissage entre deux mesures (la durée entière)
  --rate <n>            pas de l'optimiseur (${TRAINER_DEFAULTS.rate})
  --batch <n>           décisions apprises à chaque pas (${TRAINER_DEFAULTS.batch})
  --seed <n>            graine (1)`

/** The share of the battles kept to check what was learned. */
const CHECKING_SHARE = 0.2

/** The decisions of a part measured at most. */
const MOST_MEASURED = 2000

const OPTIONS = ["out", "weights", "seconds", "every", "rate", "batch", "seed"] as const

type Option = typeof OPTIONS[number]

function parse(args: readonly string[]): { files: string[], options: Partial<Record<Option, string>> } {
    const files: string[] = []
    const options: Partial<Record<Option, string>> = {}
    for(let at = 0; at < args.length; at++){
        const arg = args[at]
        if(!arg.startsWith("--")){
            files.push(arg)
            continue
        }
        const name = OPTIONS.find(each => `--${each}` === arg)
        const value = args[++at]
        if(!name || value === undefined) throw new UsageError(`train : option invalide « ${arg} ».\n${HELP}`)
        options[name] = value
    }
    return { files, options }
}

function numberOf(text: string|undefined, name: Option, fallback: number): number {
    if(text === undefined) return fallback
    const value = Number(text)
    if(!Number.isFinite(value) || value <= 0){
        throw new UsageError(`train : --${name} attend un nombre positif, pas « ${text} ».`)
    }
    return value
}

function bytesOf(path: string): Uint8Array {
    try {
        return readFileSync(path)
    }
    catch(error){
        throw new UsageError(`train : « ${path} » illisible : ${error instanceof Error ? error.message : error}`)
    }
}

function recordsOf(files: readonly string[], write: (line: string) => void): CortexRecord[] {
    return files.flatMap(file => {
        const { records, spoiled } = readRecords(bytesOf(file))
        if(spoiled > 0) write(`${file} : ${spoiled} bloc(s) abîmé(s) passé(s)`)
        return records
    })
}

function startOf(path: string|undefined, rng: Rng): CortexWeights {
    if(path === undefined) return randomWeights(rng)
    return readWeights(JSON.parse(new TextDecoder().decode(bytesOf(path))))
}

/** The weights as a file holds them, their numbers kept to what a float tells. */
function written(weights: CortexWeights): string {
    return JSON.stringify(weights, (_, value: unknown) => {
        return typeof value === "number" && !Number.isInteger(value) ? Number(value.toPrecision(7)) : value
    })
}

function told({ loss, found }: Measure): string {
    return `perte ${loss.toFixed(4)}, meilleure chaîne trouvée ${(found * 100).toFixed(0)} %`
}

/** Run `train` with its arguments. */
export function train(args: readonly string[], write: (line: string) => void): void {
    if(args.includes("--help")){
        write(HELP)
        return
    }
    const { files, options } = parse(args)
    const { out } = options
    if(files.length === 0 || out === undefined) throw new UsageError(HELP)
    const seconds = numberOf(options.seconds, "seconds", 10)
    const every = numberOf(options.every, "every", seconds)
    const rate = numberOf(options.rate, "rate", TRAINER_DEFAULTS.rate)
    const batch = Math.ceil(numberOf(options.batch, "batch", TRAINER_DEFAULTS.batch))
    const rng = new Rng(Math.ceil(numberOf(options.seed, "seed", 1)))

    const records = recordsOf(files, write).filter(teaches)
    if(records.length === 0) throw new UsageError("train : aucune décision dont les chaînes se distinguent.")
    const { training, checking } = splitRecords(records, CHECKING_SHARE, rng)
    const trainer = new CortexTrainer(startOf(options.weights, rng), training, rng, {
        ...TRAINER_DEFAULTS, rate, batch,
    })
    write(`${training.length} décisions pour apprendre, ${checking.length} pour vérifier`)
    const parts = [["apprentissage", training], ["vérification", checking]] as const
    let best = Infinity
    let bestAt = "avant"
    /** Measure each part, and write the weights when they check better than any before. */
    const measure = (when: string): void => {
        for(const [name, part] of parts){
            if(part.length === 0) continue
            const measured = trainer.measure(part.slice(0, MOST_MEASURED))
            write(`${when}  ${name} : ${told(measured)}`)
            if(part === checking && measured.loss < best){
                best = measured.loss
                bestAt = when
                writeFileSync(out, written(trainer.weights()), "utf8")
            }
        }
    }
    measure("avant")
    let spent = 0
    let steps = 0
    while(spent < seconds){
        const aim = Math.min(every, seconds - spent)
        const start = performance.now()
        while(performance.now() - start < aim * 1000){
            trainer.step()
            steps++
        }
        spent += aim
        measure(spent < seconds ? `à ${spent} s` : "après")
    }
    write(`${steps} pas en ${seconds} s, ${(steps * batch / seconds).toFixed(0)} décisions par seconde`)
    if(checking.length === 0) writeFileSync(out, written(trainer.weights()), "utf8")
    write(checking.length === 0
        ? `poids écrits dans ${out}`
        : `poids écrits dans ${out} : ceux de « ${bestAt} », perte de vérification ${best.toFixed(4)}`)
}
