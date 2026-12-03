import { spawnSync } from "node:child_process"
import { appendFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "../../..")

const [name, seed, slices = "5", sliceMinutes = "20", total = "100", jobs = "4"] = process.argv.slice(2)
const dir = join(HERE, `team${name}${seed}`)
const log = join(HERE, `team${name}${seed}.log`)

/** Run one step of `tune` with the frozen build, keep the end of what it told, and stop here if it failed. */
function run(step, ...extra) {
    appendFileSync(log, `\n=== ${step} ${new Date().toISOString()}\n`)
    const result = spawnSync("node", [
        join(HERE, "dist/main.mjs"), "tune", step, "--dir", dir, "--seed", seed, "--jobs", jobs, ...extra,
    ], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 })
    const told = (result.stdout ?? "").split("\n").slice(-16).join("\n")
    const errors = (result.stderr ?? "").split("\n").filter(line => !line.startsWith("sim :")).join("\n")
    appendFileSync(log, `${told}\n${errors}\n`)
    console.log(told)
    if(result.status !== 0){
        console.log(`${step} failed: status ${result.status}, signal ${result.signal}\n${errors.slice(-3000)}`)
        process.exit(1)
    }
}

for(let slice = 1; slice <= Number(slices); slice++){
    run("search", "--minutes", sliceMinutes, "--total", total)
    console.log(`batch ${name} seed ${seed} slice ${slice}/${slices} done ${new Date().toISOString()}`)
}
run("report")
