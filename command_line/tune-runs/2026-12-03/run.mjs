import { spawnSync } from "node:child_process"
import { appendFileSync, copyFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "../../..")
const SIGNALS = "lethalTaken,foeShare,focusFire,staleStatus,endBehind,endFoeReach,foeCornered"
const SLICES = 5
const LOG = join(HERE, "run.log")

/** Run one step of `tune` with the frozen build, tell the end of what it told, and stop here if it failed. */
function run(dir, seed, step, ...extra) {
    const result = spawnSync("node", [
        join(HERE, "dist/main.mjs"), "tune", step, "--dir", dir, "--seed", seed, "--jobs", "6", ...extra,
    ], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, timeout: 30 * 60_000 })
    const told = (result.stdout ?? "").split("\n").slice(-16).join("\n")
    const errors = (result.stderr ?? "").split("\n").filter(line => !line.startsWith("sim :")).join("\n")
    const text = `\n=== seed ${seed} ${step} ${new Date().toISOString()}\n${told}\n${errors}\n`
    appendFileSync(LOG, text)
    console.log(text)
    if(result.status !== 0){
        console.log(`${step} failed: status ${result.status}, signal ${result.signal}`)
        process.exit(1)
    }
}

const dirOf = seed => join(HERE, `all${seed}`)

run(dirOf("1"), "1", "screen", "--champions", join(HERE, "champions.json"), "--start", "Castor",
    "--only", SIGNALS, "--threshold", "0")
mkdirSync(dirOf("2"), { recursive: true })
copyFileSync(join(dirOf("1"), "screen.json"), join(dirOf("2"), "screen.json"))

for(const seed of ["1", "2"]){
    for(let slice = 1; slice <= SLICES; slice++){
        run(dirOf(seed), seed, "search", "--minutes", "20", "--total", "100")
    }
    run(dirOf(seed), seed, "report")
}
run(dirOf("1"), "1", "report", "--also", dirOf("2"))
