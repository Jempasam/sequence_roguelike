import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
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

const scale = (weights, factor) => Object.fromEntries(
    Object.entries(weights).map(([signal, value]) => [signal, Number((value * factor).toFixed(3))]),
)
const castor = read("champions-final.json").find(each => each.name === "tour1 B")
const [a1, a2] = [finalMeans("teamA1"), finalMeans("teamA2")]
const candidate = (name, found) => ({ name, weights: { ...castor.weights, ...found } })
const champions = [
    { name: "Castor", weights: castor.weights },
    candidate("Castor+A1", a1),
    candidate("Castor+A2", a2),
    candidate("Castor+A1x3", scale(a1, 3)),
    candidate("Castor+A2x3", scale(a2, 3)),
]
writeFileSync(join(HERE, "champions-diag.json"), JSON.stringify(champions, null, 1))
mkdirSync(join(HERE, "diag"), { recursive: true })
writeFileSync(join(HERE, "diag/search.json"), JSON.stringify({ ...read("teamA2/search.json"), means: [] }, null, 1))
