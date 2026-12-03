import { spawnSync } from "node:child_process"
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "../../..")
const LOG = join(HERE, "diag.log")
const SMALL = ["lethalTaken", "foeShare", "focusFire", "staleStatus", "foeCornered"]
const read = file => JSON.parse(readFileSync(join(HERE, file), "utf8"))

/** The mean of the second half of a search, per signal. */
function finalMeans(dir) {
    const search = read(`${dir}/search.json`)
    const half = search.means.slice(Math.floor(search.means.length / 2))
    return Object.fromEntries(search.signals.map((signal, at) => [
        signal,
        Number((half.reduce((sum, means) => sum + means[at], 0) / half.length).toFixed(3)),
    ]))
}

const smallOf = (found, factor) => Object.fromEntries(
    SMALL.map(signal => [signal, Number((found[signal] * factor).toFixed(3))]),
)
const castor = read("champions.json").find(each => each.name === "Castor")
const [first, second] = [finalMeans("all1"), finalMeans("all2")]
const candidate = (name, found) => ({ name, weights: { ...castor.weights, ...found } })
const champions = [
    castor,
    candidate("petits1", smallOf(first, 1)),
    candidate("petits2", smallOf(second, 1)),
    candidate("petits1x3", smallOf(first, 3)),
    candidate("petits2x3", smallOf(second, 3)),
    candidate("tout1", first),
    candidate("tout2", second),
]
console.log(JSON.stringify({ first, second }))
writeFileSync(join(HERE, "champions-diag.json"), JSON.stringify(champions, null, 1))
mkdirSync(join(HERE, "diag"), { recursive: true })
writeFileSync(join(HERE, "diag/search.json"), JSON.stringify({ ...read("all2/search.json"), means: [] }, null, 1))

/** Run one step of `tune` with the frozen build and tell what it told. */
function run(step, ...extra) {
    const result = spawnSync("node", [
        join(HERE, "dist/main.mjs"), "tune", step, "--dir", join(HERE, "diag"), "--seed", "1", "--jobs", "6",
        ...extra,
    ], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, timeout: 30 * 60_000 })
    const errors = (result.stderr ?? "").split("\n").filter(line => !line.startsWith("sim :")).join("\n")
    const text = `\n=== ${step} ${new Date().toISOString()}\n${result.stdout ?? ""}\n${errors}\n`
    appendFileSync(LOG, text)
    console.log(text)
    if(result.status !== 0){
        console.log(`${step} failed: status ${result.status}, signal ${result.signal}`)
        process.exit(1)
    }
}

run("final", "--champions", join(HERE, "champions-diag.json"), "--minutes", "20")
run("validate", "--minutes", "12")
