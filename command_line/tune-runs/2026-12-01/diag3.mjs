import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
const read = file => JSON.parse(readFileSync(file, "utf8"))
const means = dir => {
    const s = read(`${dir}/search.json`)
    const h = s.means.slice(Math.floor(s.means.length / 2))
    return Object.fromEntries(s.signals.map((n, i) => [n, h.reduce((a, m) => a + m[i], 0) / h.length]))
}
const [m1, m2, m3] = ["teamB1", "teamB2", "teamB3"].map(means)
const round = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v.toFixed(3))]))
const avg = Object.fromEntries(Object.keys(m1).map(k => [k, (m1[k] + m2[k] + m3[k]) / 3]))
const loutre = read("champions.json").find(each => each.name === "Loutre")
const castor = read("champions-final.json").find(each => each.name === "tour1 B")
const make = (name, found) => ({ name, weights: { ...loutre.weights, ...round(found) } })
mkdirSync("diag3", { recursive: true })
writeFileSync("champions-diag3.json", JSON.stringify([
    { name: "Castor", weights: castor.weights }, make("Loutre", {}), make("B3", m3), make("B123", avg),
], null, 1))
writeFileSync("diag3/search.json", JSON.stringify({ ...read("teamA2/search.json"), means: [] }, null, 1))
