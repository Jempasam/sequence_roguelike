import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))

/** A weight settled at 0, as `tune report` tells it. */
const ZERO = 0.05
const SETTLED = 0.15

const read = file => JSON.parse(readFileSync(join(HERE, file), "utf8"))
const average = values => values.reduce((sum, value) => sum + value, 0) / values.length

/** What the two seeds of a batch say of each of its weights: 0 when both settled there, else their mean. */
function batch(name) {
    const searches = [1, 2].map(seed => read(`team${name}${seed}/search.json`))
    return Object.fromEntries(searches[0].signals.map(signal => {
        const found = searches.map(search => {
            const at = search.signals.indexOf(signal)
            const half = search.means.slice(Math.floor(search.means.length / 2))
            const zero = Math.abs(search.mean[at]) <= ZERO && search.spread[at] <= SETTLED
            return { value: average(half.map(means => means[at])), zero }
        })
        const retired = found.every(each => each.zero)
        const value = retired ? 0 : average(found.map(each => each.value))
        console.log(`${name} ${signal} : ${found.map(each => each.value.toFixed(3)).join(" / ")} -> `
            + `${value.toFixed(3)}${retired ? " (retiré)" : ""}`)
        return [signal, Number(value.toFixed(3))]
    }))
}

const loutre = read("champions.json").find(each => each.name === "Loutre")
const [a, b] = [batch("A"), batch("B")]
const candidate = (name, ...found) => ({ name, weights: Object.assign({}, loutre.weights, ...found) })
const champions = [loutre, candidate("tour1", a, b), candidate("tour1 A", a), candidate("tour1 B", b)]
writeFileSync(join(HERE, "champions-final.json"), JSON.stringify(champions, null, 1))

// `final` READS A SEARCH: ONE WITHOUT ITS MEANS, SO ONLY THE CHAMPIONS AND THE DEFAULTS RUN //
mkdirSync(join(HERE, "final"), { recursive: true })
writeFileSync(join(HERE, "final/search.json"), JSON.stringify({ ...read("teamA2/search.json"), means: [] }, null, 1))
