// Generates the tiles of the arenas in relief, a meter each, 6 pixels a meter, in
// raw_assets/mecard/arena/relief/<theme>/. See ARENA.md.
//   node scripts/arenaArt/relief.mjs
// Then render them: npm run art -- mecard/arena, and index them: npm run assets.
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { THEMES } from "./themes.mjs"

const TILE = 6

/** How far from the floor a pixel is told to be, for a theme to draw no rail. */
const FAR = 9

/** A hash of a pixel of the tile, 0..1, the same on every tile. */
const hash = (x, y, seed = 0) => {
    let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// SIDES: EACH PAINTS A VERTICAL FACE OF A METER, FROM MATERIALS OF THE PALETTE OF ITS THEME //

/** Planks 3 pixels high, a joint staggered on each. */
const strakes = (a, b, seam) => (x, y) => {
    if(y % 3 === 2) return [seam, 4]
    if(x === (y < 3 ? 1 : 4)) return [seam, 4]
    return [y % 3 === 0 ? a : b, 5]
}

/** A frame around braces. */
const framed = (body, brace, frame) => (x, y) => {
    if(x === 0 || y === 0 || y === TILE - 1) return [frame, 6]
    if(x === y || x + y === TILE - 1) return [brace, 6]
    return [body, 5]
}

/** Courses of bricks. */
const masonry = (a, b, seam) => (x, y) => {
    if(y % 3 === 2) return [seam, 4]
    if(x === (y < 3 ? 0 : 3)) return [seam, 4]
    return [hash(x, y, 1) < 0.25 ? b : a, 6]
}

/** Upright posts. */
const posts = (a, b, seam) => (x, y) => {
    return x % 3 === 0 ? [seam, 4] : [hash(x, y >> 1, 3) < 0.3 ? b : a, x % 3 === 1 ? 7 : 6]
}

/** Rough rock. */
const rock = (a, b, seam) => (x, y) => {
    if((x + (y >> 1) * 2) % 4 === 0 && y % 2 === 0) return [seam, 4]
    return [hash(x >> 1, y >> 1, 9) < 0.5 ? a : b, hash(x, y, 2) < 0.4 ? 6 : 5]
}

/** Staves held by two hoops. */
const hooped = (body, hoop, seam) => (x, y) => {
    if(y === 1 || y === 4) return [hoop, 7]
    return x % 2 === 0 ? [seam, 5] : [body, 6]
}

/** A paper screen in its wooden grid. */
const screen = (paper, wood) => (x, y) => x % 3 === 0 || y % 3 === 0 ? [wood, 6] : [paper, 5]

/** A beam seen from above, two pixels wide: a lit edge, then pegs. */
const rail = ([lit, body, peg]) => (x, y) => y === 0 ? [lit, 8] : [x === 2 ? peg : body, 6]

/** What each theme adds to its sheet: the faces of its edge and of its blocks, and the colors of its beam. */
const FACES = {
    navire: [strakes(4, 3, 6), framed(5, 4, 6), [7, 4, 6]],
    cale: [posts(4, 7, 6), hooped(4, 5, 6), [5, 7, 6]],
    taverne: [posts(2, 3, 6), posts(4, 2, 6), [5, 3, 6]],
    quai: [masonry(3, 2, 4), framed(7, 6, 6), [5, 4, 6]],
    lac: [rock(7, 2, 6), rock(2, 3, 4), [3, 4, 6]],
    banquise: [rock(3, 4, 6), rock(7, 1, 3), [5, 1, 4]],
    grotte: [rock(2, 7, 4), rock(3, 2, 4), [3, 6, 4]],
    galerie: [rock(2, 1, 4), framed(3, 4, 2), [5, 6, 4]],
    donjon: [masonry(2, 1, 4), masonry(3, 2, 1), [5, 2, 1]],
    caveau: [masonry(2, 1, 4), masonry(3, 2, 6), [5, 3, 1]],
    rempart: [masonry(2, 4, 0), masonry(3, 2, 4), [5, 3, 4]],
    cimetiere: [rock(2, 1, 4), masonry(5, 5, 6), [5, 6, 4]],
    enfer: [rock(5, 3, 4), rock(5, 3, 4), [5, 3, 4]],
    basalte: [posts(5, 3, 4), posts(3, 2, 4), [5, 3, 4]],
    marais: [rock(3, 2, 4), posts(6, 2, 4), [7, 3, 4]],
    "sous-bois": [rock(2, 1, 6), posts(4, 5, 6), [5, 4, 6]],
    tatami: [screen(5, 1), strakes(7, 1, 6), [7, 1, 6]],
    jardin: [rock(4, 5, 7), rock(6, 5, 4), [6, 4, 5]],
    tole: [framed(2, 4, 1), hooped(4, 5, 6), [7, 5, 6]],
}

/** A tile drawn three times across and down: the game shows its middle, shaded as a tile among others. */
function render(palette, pixel, high, light) {
    const materials = []
    const depth = []
    for(let y = 0; y < 3 * high; y++){
        let m = ""
        let d = ""
        for(let x = 0; x < 3 * TILE; x++){
            const [material, height] = pixel(x % TILE, y % high)
            m += material
            d += height.toString(36)
        }
        materials.push(m)
        depth.push(d)
    }
    return { palette, pixels: { materials, depth }, render: { preset: "smooth_no_outline", light } }
}

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../../raw_assets/mecard/arena/relief")
for(const [name, theme] of Object.entries(THEMES)){
    const faces = FACES[name]
    if(!faces) throw new Error(`no faces for the theme ${name}`)
    const [edge, block, beam] = faces
    const { palette, light = 135 } = theme
    const tiles = {
        sol: [(x, y) => theme.floor(x, y, 0), TILE],
        dehors: [(x, y) => theme.wall(x, y, FAR), TILE],
        bloc: [(x, y) => theme.block(x, y, FAR), TILE],
        flanc: [edge, TILE],
        "flanc-bloc": [block, TILE],
        bord: [rail(beam), 2],
    }
    mkdirSync(join(OUT, name), { recursive: true })
    for(const [tile, [pixel, high]] of Object.entries(tiles)){
        writeFileSync(join(OUT, name, `${tile}.pic.json`), `${JSON.stringify(render(palette, pixel, high, light))}\n`)
    }
}
