// A theme: a palette and what each kind of ground draws at a pixel of its tile (tx, ty in 0..5), `near`
// being the distance in pixels to the nearest floor. A pixel is [material, depth].

/** A hash of a pixel of the tile, 0..1, the same on every tile: textures repeat each meter. */
const hash = (x, y, seed = 0) => {
    let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Planks 3 pixels wide running across, a butt joint staggered on each row. */
const planks = (base, seam, knot, d = 4) => (x, y) => {
    const row = y < 3 ? 0 : 1
    if(y === 0 || y === 3) return [seam, d - 1]
    if(x === (row === 0 ? 0 : 3)) return [seam, d - 1]
    if(row === 0 && y === 2 && x >= 2 && x <= 4) return [knot, d]
    if(row === 1 && y === 4 && x >= 4) return [knot, d]
    return [base, d]
}

/** Flagstones of a meter, two tones. */
const flags = (base, alt, seam, d = 4) => (x, y) => {
    if(x === 0 || y === 0) return [seam, d - 1]
    return [hash(x >> 1, y >> 1, 8) < 0.35 ? alt : base, d]
}

/** Bricks of a meter by a third. */
const bricks = (base, alt, seam, d = 6) => (x, y) => {
    const row = y >> 1
    if(y % 2 === 0) return [seam, d - 1]
    if(x === (row % 2) * 3) return [seam, d - 1]
    return [hash(x, y, 1) < 0.25 ? alt : base, d]
}

/** Round cobbles, staggered. */
const cobbles = (base, alt, seam, d = 4) => (x, y) => {
    const row = y / 3 | 0
    const xx = (x + row * 2) % 6
    if(y % 3 === 0 || xx % 3 === 0) return [seam, d - 1]
    return [hash(xx / 3 | 0, row, 2) < 0.5 ? base : alt, d]
}

/** A speckled ground. */
const speckle = (base, alt, spark, density, d = 4, seed = 0) => (x, y) => {
    const h = hash(x, y, seed)
    if(h < density) return [alt, d - 1]
    if(h > 1 - density / 2 && spark !== null) return [spark, d]
    return [base, d]
}

/** Waves of foam on water. */
const water = (deep, foam, d = 0) => (x, y) => {
    if(y === 1 && (x === 1 || x === 2)) return [foam, d + 1]
    if(y === 4 && x >= 3) return [foam, d + 1]
    return [deep, d]
}

/** Lines raked in gravel. */
const raked = (base, line, d = 4) => (x, y) => y % 2 === 0 ? [line, d - 1] : [base, d]

/** Mats of straw, a border along two sides of each. */
const mats = (base, alt, border, d = 4) => (x, y) => {
    if(y === 0 || (x === 0 && y < 3) || (x === 3 && y >= 3)) return [border, d - 1]
    return [y % 2 === 0 ? alt : base, d]
}

/** Metal plates of a meter, rivets at the corners. */
const plates = (base, alt, seam, rivet, d = 4) => (x, y) => {
    if(x === 0 || y === 0) return [seam, d - 1]
    if((x === 1 && y === 1) || (x === 4 && y === 4)) return [rivet, d + 1]
    return [(x + y) % 5 === 0 ? alt : base, d]
}

/** Ice: pale with cracks. */
const ice = (base, crack, glint, d = 4) => (x, y) => {
    if(x === y || x === y + 1 && y > 2) return hash(x, y, 4) < 0.6 ? [crack, d - 1] : [base, d]
    if(hash(x, y, 5) > 0.92) return [glint, d]
    return [base, d]
}

/** Lava: a molten ground broken by crust. */
const lava = (glow, crust, d = 0) => (x, y) => hash(x, y, 6) < 0.3 ? [crust, d + 1] : [glow, d]

/** Grass with blades. */
const grass = (base, alt, blade, d = 4) => (x, y) => {
    const h = hash(x, y, 7)
    if(h < 0.2) return [alt, d - 1]
    if(h > 0.88 || (x === 2 && y === 3)) return [blade, d]
    return [base, d]
}

/** A theme from its parts, a rail being the edge between floor and what lies around. */
const theme = ({ palette, floor, wall, block, rail, light = 135 }) => ({
    palette, light, floor,
    wall: (x, y, near) => near <= 1 ? rail : wall(x, y, near),
    block: (x, y, near) => near <= 1 ? rail : block(x, y, near),
})

/** A block that is a crate or a stack: braces over a body. */
const crate = (body, brace, d = 8) => (x, y) => x === y || x + y === 5 ? [brace, d] : [body, d + 1]

/** A block that is a mesh of diamonds. */
const diamonds = (body, line, d = 8) => (x, y) => {
    return (x + y) % 3 === 0 || (x - y + 6) % 3 === 0 ? [line, d] : [body, d + 1]
}

/** A block of rounded stones. */
const boulders = (a, b, seam, d = 8) => (x, y) => {
    const h = hash(x >> 1, y >> 1, 9)
    if(x % 3 === 0 && y % 3 === 0) return [seam, d]
    return [h < 0.5 ? a : b, d + 1]
}

/** Vertical timbers. */
const timbers = (a, b, seam, d = 6) => (x, y) => {
    return x % 3 === 0 ? [seam, d - 1] : [hash(x, y >> 1, 3) < 0.3 ? b : a, d]
}

export const THEMES = {
    navire: theme({
        palette: ["#1d4f73", "#8cc3d9", "#b98a56", "#94683c", "#8a5a32", "#c8a06a", "#5e3d22", "#d9b07a"].map(color => ({ color })),
        floor: planks(2, 3, 7),
        wall: water(0, 1),
        block: crate(5, 6),
        rail: [4, 7],
    }),
    cale: theme({
        palette: ["#20160f", "#2f2117", "#4a3524", "#1a110b", "#6e4f30", "#a88050", "#120c08", "#5c4630"].map(color => ({ color })),
        floor: planks(2, 3, 1),
        wall: timbers(0, 1, 6, 7),
        block: (x, y) => y === 1 || y === 4 ? [5, 9] : x === 0 ? [6, 8] : [4, 9],
        rail: [7, 7],
    }),
    quai: theme({
        palette: ["#2c5d73", "#7fb6c4", "#9a9288", "#6d665e", "#4a463f", "#b8aea0", "#55442c", "#c4a470"].map(color => ({ color })),
        floor: cobbles(2, 5, 3),
        wall: water(0, 1),
        block: crate(7, 6),
        rail: [4, 6],
    }),
    taverne: theme({
        palette: ["#2b1c12", "#3d2a1a", "#8a5a34", "#6b4426", "#a8723e", "#c8a06a", "#17100a", "#e0c090"].map(color => ({ color })),
        floor: (x, y) => y === 0 || x === 0 ? [3, 3] : [(x + y) % 6 < 3 ? 2 : 4, 4],
        wall: timbers(0, 1, 6, 7),
        block: planks(5, 3, 7, 8),
        rail: [6, 7],
    }),
    grotte: theme({
        palette: ["#2e2a27", "#4a433d", "#6b6259", "#857a6c", "#1c1917", "#9b8d7b", "#3b342e", "#5c5248"].map(color => ({ color })),
        floor: speckle(2, 1, 3, 0.18),
        wall: speckle(0, 4, 6, 0.25, 7, 3),
        block: boulders(1, 6, 4),
        rail: [4, 6],
    }),
    lac: theme({
        palette: ["#0d2230", "#1e4558", "#6b6259", "#857a6c", "#4a433d", "#9b8d7b", "#08141c", "#5c5248"].map(color => ({ color })),
        floor: speckle(2, 4, 3, 0.2),
        wall: water(0, 1),
        block: boulders(7, 4, 6),
        rail: [4, 6],
    }),
    banquise: theme({
        palette: ["#18364f", "#9fd3e8", "#d9f0f8", "#7ab4d0", "#4f8aa8", "#ffffff", "#2b5a78", "#bfe2f0"].map(color => ({ color })),
        floor: ice(1, 3, 5),
        wall: water(0, 6),
        block: boulders(2, 7, 3),
        rail: [5, 6],
    }),
    galerie: theme({
        palette: ["#2a1f18", "#4a3828", "#6b5238", "#8a6a44", "#1a120d", "#a08560", "#3b2c20", "#5a4a3a"].map(color => ({ color })),
        floor: (x, y) => {
            if(y !== 2 && y !== 3) return speckle(2, 1, null, 0.15)(x, y)
            return x % 3 === 0 ? [5, 5] : [3, 4]
        },
        wall: speckle(0, 4, 6, 0.25, 7, 5),
        block: crate(3, 4),
        rail: [6, 7],
    }),
    caveau: theme({
        palette: ["#1c1e22", "#3a3f46", "#5a6068", "#7a828c", "#101214", "#9aa2ac", "#2a2e34", "#d8d4c4"].map(color => ({ color })),
        floor: flags(2, 1, 4),
        wall: bricks(1, 6, 4),
        block: (x, y) => {
            const cross = (x === 2 || x === 3) && y > 0 && y < 5 || (y === 2 || y === 3) && x > 0 && x < 5
            return cross ? [7, 9] : [3, 8]
        },
        rail: [3, 7],
    }),
    cimetiere: theme({
        palette: ["#10181a", "#24352c", "#385040", "#4e6a52", "#0a0f10", "#7a8a8a", "#2a2a2e", "#a8b0a8"].map(color => ({ color })),
        floor: grass(2, 1, 3),
        wall: speckle(0, 4, 6, 0.3, 7, 8),
        block: (x, y) => y < 2 ? [5, 9] : x === 0 || x === 5 ? [6, 8] : [5, 9],
        rail: [6, 7],
    }),
    enfer: theme({
        palette: [
            { color: "#e0451a", light: 0.6 }, { color: "#8a1c10" }, { color: "#2a1418" }, { color: "#42222a" },
            { color: "#12090c" }, { color: "#6b2f38" }, { color: "#f0a030", light: 0.7 }, { color: "#1c0e12" },
        ],
        floor: flags(3, 2, 4),
        wall: (x, y) => hash(x, y, 6) < 0.15 ? [6, 1] : lava(0, 1)(x, y),
        block: boulders(5, 3, 1),
        rail: [6, 6],
    }),
    basalte: theme({
        palette: [
            { color: "#d8461c", light: 0.5 }, { color: "#8a2a14" }, { color: "#2e2c30" }, { color: "#46444a" },
            { color: "#18171a" }, { color: "#66646c" }, { color: "#f0a838", light: 0.6 }, { color: "#242226" },
        ],
        floor: speckle(3, 2, 5, 0.2),
        wall: lava(0, 1),
        block: boulders(2, 7, 4),
        rail: [4, 6],
    }),
    marais: theme({
        palette: ["#26361f", "#3f5a2e", "#4f4a2c", "#6b6038", "#18210f", "#7a9a48", "#5a3f26", "#8a7a48"].map(color => ({ color })),
        floor: speckle(2, 6, 3, 0.25),
        wall: (x, y) => hash(x, y, 11) < 0.08 ? [5, 2] : water(0, 1, 0)(x, y),
        block: boulders(6, 4, 4),
        rail: [3, 5],
    }),
    tatami: theme({
        palette: ["#2b1c14", "#4a3020", "#c8b878", "#b0a060", "#8a7a44", "#e0d498", "#1a100a", "#6b4a2c"].map(color => ({ color })),
        floor: mats(2, 3, 4),
        wall: timbers(1, 7, 6, 7),
        block: planks(7, 6, 1, 8),
        rail: [6, 7],
    }),
    jardin: theme({
        palette: ["#2f4a28", "#4a6e3a", "#d8d0b8", "#b8b098", "#8a846c", "#6b6a64", "#8a8a84", "#1c2e18"].map(color => ({ color })),
        floor: raked(2, 3),
        wall: grass(0, 7, 1, 7),
        block: boulders(5, 6, 4),
        rail: [4, 6],
    }),
    tole: theme({
        palette: ["#14181c", "#2a3138", "#566370", "#7a8896", "#3a4550", "#c8a028", "#0a0c0e", "#9aa8b6"].map(color => ({ color })),
        floor: plates(2, 3, 1, 7),
        wall: (x, y) => (x + y) % 6 < 2 ? [1, 6] : [0, 6],
        block: (x, y) => y === 0 || y === 5 ? [5, 9] : (x === 0 || x === 5 ? [6, 8] : [4, 9]),
        rail: [5, 7],
    }),
    "sous-bois": theme({
        palette: ["#10200f", "#1f3a1a", "#3f6b2c", "#58882f", "#5a3f22", "#7a5a30", "#0a1408", "#8ab048"].map(color => ({ color })),
        floor: grass(2, 1, 7),
        wall: (x, y) => hash(x, y, 12) < 0.35 ? [1, 7] : [0, 7],
        block: (x, y) => hash(x, y, 13) < 0.3 ? [5, 9] : (x + y) % 3 === 0 ? [6, 8] : [4, 9],
        rail: [1, 6],
    }),
    donjon: theme({
        palette: ["#25262e", "#3d4050", "#6a6d7c", "#8a8d9c", "#15161c", "#a8abb8", "#503838", "#c8c0a8"].map(color => ({ color })),
        floor: flags(3, 2, 4),
        wall: bricks(1, 0, 4),
        block: diamonds(6, 4),
        rail: [5, 7],
    }),
    rempart: theme({
        palette: ["#0e1220", "#1a2038", "#6a6d7c", "#8a8d9c", "#3d4050", "#a8abb8", "#242a48", "#c8c0a8"].map(color => ({ color })),
        floor: flags(2, 3, 4),
        wall: (x, y) => hash(x, y, 15) < 0.3 ? [6, 0] : [0, 0],
        block: bricks(3, 2, 4, 9),
        rail: [5, 7],
    }),
}
