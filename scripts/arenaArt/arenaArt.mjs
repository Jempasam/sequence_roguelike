// Generates the pictures of the arenas, 6 pixels a meter, shaded and tripled by the render chain: one
// .pic.json per theme of themes.mjs, in raw_assets/mecard/arena/. See ARENA.md.
//   node scripts/arenaArt/arenaArt.mjs            writes every theme
//   node scripts/arenaArt/arenaArt.mjs navire     writes one
// Then render them: npm run art -- mecard/arena, and index them: npm run assets.
import { writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { THEMES } from "./themes.mjs"

export const TILE = 6

const SHEET = [
    "#########",
    "#MM###MM#",
    "#MMMMMMM#",
    "##M###M##",
    "##M###M##",
    "##M###M##",
    "#MMMMMMM#",
    "#MM###MM#",
    "#########",
]
const SLANTS = [
    "############",
    "##/MMMMMM\\##",
    "#/MMMMMMMM\\#",
    "#MMM/##\\MMM#",
    "#MM/####\\MM#",
    "#MM######MM#",
    "#MM######MM#",
    "#MM\\####/MM#",
    "#MMM\\##/MMM#",
    "#\\MMMMMMMM/#",
    "##\\MMMMMM/##",
    "############",
]
const CELLS_X = 21
const CELLS_Y = 12

/** The cell characters of the whole picture. */
function cells() {
    const grid = Array.from({ length: CELLS_Y }, () => Array(CELLS_X).fill("#"))
    SHEET.forEach((row, y) => [...row].forEach((c, x) => { grid[y][x] = c }))
    SLANTS.forEach((row, y) => [...row].forEach((c, x) => { grid[y][9 + x] = c }))
    return grid
}

/** What kind of ground each pixel is: "floor", "wall" or "block" (a wall enclosed by floor). */
function kinds(grid) {
    const width = CELLS_X * TILE
    const height = CELLS_Y * TILE
    const kind = Array.from({ length: height }, () => Array(width).fill("wall"))
    const floorSide = (cx, cy, c) => {
        const at = (x, y) => grid[y]?.[x] ?? "#"
        const solid = ch => ch === "M"
        if(c === "/") return solid(at(cx - 1, cy)) || solid(at(cx, cy - 1)) ? "upper" : "lower"
        return solid(at(cx + 1, cy)) || solid(at(cx, cy - 1)) ? "upper" : "lower"
    }
    for(let cy = 0; cy < CELLS_Y; cy++) for(let cx = 0; cx < CELLS_X; cx++){
        const c = grid[cy][cx]
        const side = c === "/" || c === "\\" ? floorSide(cx, cy, c) : null
        for(let y = 0; y < TILE; y++) for(let x = 0; x < TILE; x++){
            let floor = c === "M"
            if(c === "/"){
                const upperLeft = x + y + 1 < TILE
                floor = side === "upper" ? upperLeft : !upperLeft
            }
            if(c === "\\"){
                const belowLeft = y > x
                floor = side === "upper" ? !belowLeft : belowLeft
            }
            kind[cy * TILE + y][cx * TILE + x] = floor ? "floor" : "wall"
        }
    }
    // WALLS ENCLOSED BY THE FLOOR ARE BLOCKS //
    const outside = Array.from({ length: height }, () => Array(width).fill(false))
    const queue = []
    const push = (x, y) => {
        if(x < 0 || y < 0 || x >= width || y >= height || outside[y][x] || kind[y][x] !== "wall") return
        outside[y][x] = true
        queue.push([x, y])
    }
    // each block of the picture has its own outer wall: start from its border pixels
    const regions = [[0, 0, 9 * TILE, 9 * TILE], [9 * TILE, 0, 21 * TILE, 12 * TILE]]
    for(const [x0, y0, x1, y1] of regions){
        for(let x = x0; x < x1; x++){ push(x, y0); push(x, y1 - 1) }
        for(let y = y0; y < y1; y++){ push(x0, y); push(x1 - 1, y) }
    }
    while(queue.length){
        const [x, y] = queue.pop()
        push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1)
    }
    for(let y = 0; y < height; y++) for(let x = 0; x < width; x++){
        if(kind[y][x] === "wall" && !outside[y][x]) kind[y][x] = "block"
    }
    // the unused rows under the sheet stay wall
    return kind
}

/** The distance of each pixel to the nearest floor one, in pixels (chessboard). */
function distances(kind, limit) {
    return kind.map((row, y) => row.map((k, x) => {
        if(k === "floor") return 0
        for(let d = 1; d <= limit; d++){
            for(let yy = y - d; yy <= y + d; yy++) for(let xx = x - d; xx <= x + d; xx++){
                if(Math.max(Math.abs(xx - x), Math.abs(yy - y)) !== d) continue
                if(kind[yy]?.[xx] === "floor") return d
            }
        }
        return limit + 1
    }))
}

function render(name) {
    const theme = THEMES[name]
    if(!theme) throw new Error(`no theme ${name}`)
    const kind = kinds(cells())
    const dist = distances(kind, 2)
    const materials = []
    const depth = []
    for(let y = 0; y < kind.length; y++){
        let m = ""
        let d = ""
        for(let x = 0; x < kind[0].length; x++){
            const tx = x % TILE
            const ty = y % TILE
            const near = dist[y][x]
            const pixel = kind[y][x] === "floor" ? theme.floor(tx, ty, near)
                : kind[y][x] === "block" ? theme.block(tx, ty, near) : theme.wall(tx, ty, near)
            m += pixel[0]
            d += pixel[1]
        }
        materials.push(m)
        depth.push(d)
    }
    return {
        palette: theme.palette,
        pixels: { materials, depth },
        render: { preset: "smooth_no_outline", light: theme.light ?? 135 },
    }
}

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../../raw_assets/mecard/arena")
const [only] = process.argv.slice(2)
for(const name of only ? [only] : Object.keys(THEMES)){
    writeFileSync(join(OUT, `${name}.pic.json`), `${JSON.stringify(render(name))}\n`)
}
