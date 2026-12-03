// Generates the landmarks of the arenas in relief, 12 pixels drawn a meter, 36 texels once rendered, in
// raw_assets/mecard/arena/relief/landmark/, from the paintings of landmarks/. See ARENA.md.
//   node scripts/arenaArt/landmarks.mjs
// Then render them: npm run art -- mecard/arena, and index them: npm run assets.
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { FEET } from "./landmarks/feet.mjs"
import { INLAND } from "./landmarks/land.mjs"
import { WATERSIDE } from "./landmarks/water.mjs"

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../../raw_assets/mecard/arena/relief/landmark")
mkdirSync(OUT, { recursive: true })
for(const [name, { palette, rows, stands }] of Object.entries({ ...WATERSIDE, ...INLAND, ...FEET })){
    const document = {
        palette: palette.map(each => typeof each === "string" ? { color: each } : each),
        pixels: { materials: rows },
        filters: ["auto_depth"],
        render: { preset: stands ? "smooth_complete" : "smooth_no_outline", light: 135 },
    }
    writeFileSync(join(OUT, `${name}.pic.json`), `${JSON.stringify(document)}\n`)
}
