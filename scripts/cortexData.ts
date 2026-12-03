// Writes down decisions of the cortex AI over many kinds of fights, for its training: kits and monsters
// played by it, alone or in teams, against monsters and kits led by several AIs. Some kits and monsters are
// never played, to check what the network does with those it has not seen. Several processes run the built
// command line side by side, each writing its own file.
//   npm run build -w @game/command_line
//   node scripts/cortexData.ts --dir cortex_data --minutes 10 [--processes 8] [--weights weights.json]

import { execFile, execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs"
import { availableParallelism } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const CLI = join(REPO, "command_line", "dist", "main.mjs")

/** The kits never played by the cortex, nor met. */
const HELD_KITS = ["Bagarreur", "Spectre", "Torero", "Druide", "Voleur d'ombre", "Chaman"]

/** The monsters never played by the cortex; those of the fights of the biomes are still met. */
const HELD_MONSTERS = ["Brute", "Sniper", "Troll", "Slime", "Pirate au harpon"]

/** The mark a block of records starts with, as in recordBytes.ts. */
const RECORD_MARK = 0x32585443

/** The battles of a run of the command line. */
const GAMES = 4

/** How long a run may last before it is stopped, in milliseconds. */
const MOST_TIME = 120_000

const BIOMES = "random:[fight:cave,fight:forest,fight:mine,fight:hell]"

function option(name: string, fallback: string): string {
    const at = process.argv.indexOf(`--${name}`)
    return at < 0 ? fallback : process.argv[at + 1]
}

const directory = resolve(option("dir", "cortex_data"))
const minutes = Number(option("minutes", "10"))
const processes = Number(option("processes", String(Math.max(1, availableParallelism() - 4))))
const weights = option("weights", "")

function namesOf(catalog: string, held: readonly string[]): string[] {
    const listed = execFileSync(process.execPath, [CLI, "list", catalog], { encoding: "utf8" })
    return listed.split("\n").map(name => name.trim()).filter(name => name !== "" && !held.includes(name))
}

const unspaced = (name: string): string => name.replace(/\s/g, "")
const kits = `random:[${namesOf("kits", HELD_KITS).map(name => `kit:${unspaced(name)}`).join(",")}]`
const monsters = `random:[${namesOf("monsters", HELD_MONSTERS)
    .map(name => `monster:${unspaced(name)}`).join(",")}]`

function pick<T>(options: readonly T[]): T {
    return options[Math.floor(Math.random() * options.length)]
}

/** The cortex that writes down its decisions in a file. */
function recorder(file: string): string {
    const known = weights === "" ? "" : `weights:${resolve(weights)};`
    return `cortex(${known}finalists:24;explored:8;record:${file.replaceAll("\\", "/")})`
}

/** The fights met: who plays on each side, and which AIs lead the foes. */
const SCENARIOS: readonly { match: string, foes: "monsters"|"kits" }[] = [
    { match: `${kits}/${BIOMES}`, foes: "monsters" },
    { match: `${kits}+${kits}/${BIOMES}`, foes: "monsters" },
    { match: `${kits}+${kits}+${kits}/${BIOMES}`, foes: "monsters" },
    { match: `${kits}/${kits}`, foes: "kits" },
    { match: `${kits}+${kits}/${kits}+${kits}`, foes: "kits" },
    { match: `${monsters}/${kits}`, foes: "kits" },
    { match: `${monsters}+${monsters}+${monsters}/${kits}+${kits}`, foes: "kits" },
    { match: `${kits}+${monsters}/${BIOMES}`, foes: "monsters" },
    { match: `${kits}+${monsters}/${kits}+${kits}`, foes: "kits" },
]

/** Where the fights of the biomes are drawn from: the layers of the map, and the kind of fight. */
const PLACES = [
    ["--layer", "0-3"], ["--layer", "0-3"], ["--layer", "4-8"],
    ["--layer", "4-8", "--fight", "elite"],
]

function argumentsOf(run: number, file: string): string[] {
    const scenario = SCENARIOS[run % SCENARIOS.length]
    const played = recorder(file)
    const foes = scenario.foes === "monsters"
        ? pick(["deck", "deck", "random"])
        : pick([played, "funnel_heuristic", "deck"])
    return [
        CLI, "sim", "--match", scenario.match, "--ai", `allies=${played},foes=${foes}`,
        ...pick(PLACES), "--level", pick(["1", "1", "2", "3"]), "--games", String(GAMES),
        "--seed", String(run + 1), "--max-rounds", "12", "--stall", "5", "--jobs", "1", "--quiet",
        "--random-sight",
    ]
}

let runs = Number(option("first", "0"))
let failed = 0
const failures = new Set<string>()
const ends = Date.now() + minutes * 60_000

function once(file: string): Promise<void> {
    const args = argumentsOf(runs++, file)
    return new Promise(done => {
        execFile(process.execPath, args, { timeout: MOST_TIME }, (error, _, stderr) => {
            if(error){
                failed++
                const [told] = stderr.trim().split("\n")
                // THE END OF A LONG MESSAGE SAYS WHY, PAST THE SOURCE IT QUOTES //
                failures.add(error.killed ? "stopped, too long" : told.slice(-300))
            }
            done()
        })
    })
}

async function worker(slot: number): Promise<void> {
    const file = join(directory, `slot${slot}.ctx`)
    while(Date.now() < ends) await once(file)
}

/** The whole blocks of a file, see recordBytes.ts: a stopped run may leave one cut short, skipped. */
function counted(file: string): number {
    const bytes = readFileSync(file)
    const markAt = (at: number): boolean => at + 8 <= bytes.length && bytes.readUInt32LE(at) === RECORD_MARK
    let count = 0
    let at = 0
    while(at < bytes.length){
        const end = markAt(at) ? at + 8 + bytes.readUInt32LE(at + 4) : Infinity
        if(end <= bytes.length && (end + 8 > bytes.length || markAt(end))){
            count++
            at = end
            continue
        }
        at++
        while(at < bytes.length && !markAt(at)) at++
    }
    return count
}

if(!existsSync(CLI)) throw new Error("Build the command line first: npm run build -w @game/command_line")
mkdirSync(directory, { recursive: true })
await Promise.all(Array.from({ length: processes }, (_, slot) => worker(slot)))
const files = readdirSync(directory).filter(name => name.endsWith(".ctx"))
const decisions = files.reduce((sum, name) => sum + counted(join(directory, name)), 0)
console.log(`${runs} runs, ${failed} failed, ${decisions} decisions in ${files.length} files of ${directory}`)
for(const failure of failures) console.log(`  ${failure}`)
