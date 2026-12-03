import { spawnSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"

const [configFile, outFile, reps = "2", small = "10", big = "30"] = process.argv.slice(2)
const configs = JSON.parse(readFileSync(configFile, "utf8"))
const KITS = ["Mage", "Pêcheur", "Canonnier", "Bagarreur"]
const MATCH = `{[${KITS.map(kit => `kit:${kit}`).join(",")}]}/random:[fight:cave,fight:forest,fight:mine,fight:hell]`

/** One pass on one thread pinned on the first core: its wall time and the rounds it played. */
function pass(ai, games, seed) {
    const args = [
        (process.env.DIST ?? "command_line/dist/main.mjs"), "sim", "--match", `"${MATCH}"`, "--games", String(games), "--seed", String(seed),
        "--max-rounds", "30", "--soft-win", "--jobs", "1", "--ai", `"${ai}"`, "--out", "winrate,n,rounds,errors",
        "--format", "json",
    ]
    const started = performance.now()
    const run = spawnSync("cmd", ["/c", `start /b /wait /affinity 1 node ${args.join(" ")}`], {
        cwd: "C:/Users/samue/Code/Typescript/roguelike", maxBuffer: 1 << 28, encoding: "utf8", windowsVerbatimArguments: true,
    })
    const wall = performance.now() - started
    const parsed = JSON.parse(run.stdout)
    const rows = (Array.isArray(parsed) ? parsed[0] : parsed).rows
    const rounds = rows.reduce((sum, row) => sum + row.cells[1] * row.cells[2], 0)
    const winrate = rows.reduce((sum, row) => sum + row.cells[0], 0) / rows.length
    return { wall, rounds, winrate }
}

/** The milliseconds per round of an AI, the start-up and the first small pass left out. */
function steady(ai, seed) {
    const first = pass(ai, Number(small), seed)
    const second = pass(ai, Number(big), seed)
    return (second.wall - first.wall) / (second.rounds - first.rounds)
}

const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const results = []
for (const { name, ai } of configs) {
    const pairs = []
    for (let rep = 1; rep <= Number(reps); rep++) {
        const smart = steady("smart8", rep)
        const mine = steady(ai, rep)
        pairs.push({ smart, mine, ratio: mine / smart })
    }
    const result = { name, ratio: median(pairs.map(pair => pair.ratio)), ratios: pairs.map(pair => pair.ratio),
        smart: pairs.map(pair => pair.smart), mine: pairs.map(pair => pair.mine) }
    results.push(result)
    writeFileSync(outFile, JSON.stringify(results))
    console.log(`${name.padEnd(24)} x${result.ratio.toFixed(2)} smart8 (${result.ratios.map(each => each.toFixed(2)).join(" ")})  `
        + `smart8 ${result.smart.map(each => each.toFixed(1)).join("/")} ms, lui ${result.mine.map(each => each.toFixed(1)).join("/")} ms`)
}
