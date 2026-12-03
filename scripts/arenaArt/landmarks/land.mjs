// The landmarks of fire, of the depths and of the places of stone and wood, each seen from a little above.
import { canvas, grain, standing } from "./canvas.mjs"

/** A small volcano: its crater open to the eye, lava running down its flanks. */
function volcano() {
    const [ROCK, DARK, LIT, LAVA, HOT, SMOKE] = [0, 1, 2, 3, 4, 5]
    const art = canvas(48, 36)
    const rough = (base, other) => (x, y) => grain(x >> 1, y >> 1) < 0.3 ? other : base
    const cone = [[1, 36], [9, 27], [14, 18], [17, 10], [31, 10], [35, 19], [40, 28], [47, 36]]
    art.polygon(cone, rough(ROCK, DARK))
    art.polygon([[1, 36], [9, 27], [14, 18], [17, 10], [21, 12], [17, 23], [12, 36]], rough(LIT, ROCK))
    art.polygon([[31, 10], [35, 19], [40, 28], [47, 36], [36, 36], [32, 22], [28, 12]], rough(DARK, ROCK))
    // THE CRATER //
    art.ellipse(24, 11, 8, 4, DARK)
    art.ellipse(24, 11.5, 6, 2.8, LAVA)
    art.ellipse(24, 12, 3.5, 1.5, HOT)
    // THE FLOWS //
    for(const path of [
        [[21, 14], [20, 20], [22, 25], [18, 31], [19, 36]], [[28, 13], [30, 18], [29, 24], [34, 30]],
        [[24, 15], [25, 19], [24, 22]],
    ]){
        for(let at = 0; at + 1 < path.length; at++){
            art.line(...path[at], ...path[at + 1], LAVA, 2)
            art.line(...path[at], ...path[at + 1], HOT)
        }
    }
    for(const [x, y, r] of [[25, 5, 2.5], [29, 3, 3], [34, 2, 2]]) art.ellipse(x, y, r, r * 0.8, SMOKE)
    return standing(art, [
        "#4a444a", "#2a2428", "#6b6068", { color: "#ff5a14", light: 0.9 }, { color: "#ffd050", light: 1 },
        { color: "#8a868c", alpha: 0.65 },
    ])
}

/** A colossal skull, sunk to its jaw, fire in its sockets. */
function skull() {
    const [BONE, LIT, SHADE, HOLE, FIRE, HOT, HORN] = [0, 1, 2, 3, 4, 5, 6]
    const art = canvas(30, 24)
    art.polygon([[6, 9], [1, 6], [1, 1], [3, 4], [9, 6]], HORN)
    art.polygon([[24, 9], [29, 6], [29, 1], [27, 4], [21, 6]], HORN)
    art.ellipse(15, 11, 11, 9, BONE)
    art.ellipse(13, 7, 6, 4, LIT)
    art.polygon([[7, 15], [23, 15], [21, 23], [9, 23]], SHADE)
    for(const x of [10, 20]){
        art.ellipse(x, 12.5, 3.4, 3, HOLE)
        art.ellipse(x, 13, 1.8, 1.5, FIRE)
        art.set(x, 13, HOT)
    }
    art.polygon([[15, 15], [17, 19], [13, 19]], HOLE)
    art.rect(9, 21, 12, 3, x => x % 2 === 0 ? LIT : HOLE)
    art.line(18, 2, 16, 6, SHADE)
    art.line(16, 6, 18, 8, SHADE)
    return standing(art, [
        "#c8bca0", "#e8e0c8", "#94866e", "#1c1014", { color: "#ff6a18", light: 0.9 },
        { color: "#ffd050", light: 1 }, "#6b4a3a",
    ])
}

/** A sheaf of great crystals out of a rock. */
function crystal() {
    const [LIT, BODY, SHADE, SPARK, ROCK, DARK] = [0, 1, 2, 3, 4, 5]
    const art = canvas(24, 30)
    const prism = (x, top, base, half, lean) => {
        art.polygon([[x + lean, top], [x + lean + half, top + 5], [x + half, base], [x, base]], SHADE)
        art.polygon([[x + lean, top], [x + lean - half, top + 5], [x - half, base], [x, base]], BODY)
        art.line(x + lean, top + 1, x, base - 1, LIT)
    }
    prism(6, 11, 27, 3, -3)
    prism(18, 9, 27, 3, 3)
    prism(12, 1, 27, 4, 0)
    prism(9, 17, 28, 2, -2)
    prism(16, 18, 28, 2, 1)
    art.ellipse(12, 27, 11, 3, (x, y) => grain(x, y) < 0.4 ? DARK : ROCK)
    for(const [x, y] of [[12, 4], [4, 14], [20, 13], [14, 20]]) art.set(x, y, SPARK)
    return standing(art, [
        { color: "#a8e8f8", light: 0.3 }, { color: "#58c0d8", light: 0.15 }, { color: "#2e6c94", light: 0.05 },
        { color: "#ffffff", light: 0.7 }, "#6b6259", "#4a433d",
    ])
}

/** A mine cart heaped with ore, on a bit of rail. */
function minecart() {
    const [IRON, DARK, RIM, ORE, ROCK, WOOD, GLINT] = [0, 1, 2, 3, 4, 5, 6]
    const art = canvas(24, 18)
    for(let x = 1; x < 23; x += 4) art.rect(x, 15, 2, 3, WOOD)
    art.rect(0, 15, 24, 1, RIM)
    art.ellipse(12, 5, 8, 4.5, (x, y) => grain(x, y) < 0.25 ? ORE : ROCK)
    art.polygon([[2, 6], [22, 6], [19, 13], [5, 13]], IRON)
    art.rect(2, 5, 20, 2, RIM)
    art.line(8, 7, 9, 12, DARK)
    art.line(15, 7, 14, 12, DARK)
    for(const x of [7, 17]){
        art.ellipse(x, 14, 2.5, 2.5, DARK)
        art.set(x, 14, RIM)
    }
    art.set(10, 2, GLINT)
    art.set(15, 4, GLINT)
    return standing(art, [
        "#5a6068", "#2a2c30", "#9a9aa4", { color: "#d8a838", light: 0.35 }, "#6b6259", "#6e4f30",
        { color: "#fff0a0", light: 0.9 },
    ])
}

/** A mausoleum: its pediment, two columns and an iron door under a slate roof. */
function mausoleum() {
    const [STONE, LIT, SHADE, ROOF, SLATE, IRON, DOOR, MOSS] = [0, 1, 2, 3, 4, 5, 6, 7]
    const art = canvas(34, 30)
    art.polygon([[9, 2], [25, 2], [32, 11], [2, 11]], (x, y) => y % 3 === 0 ? SLATE : ROOF)
    art.polygon([[3, 13], [17, 6], [31, 13]], LIT)
    art.polygon([[8, 12], [17, 8], [26, 12]], SHADE)
    art.rect(16, 0, 2, 7, LIT)
    art.rect(14, 2, 6, 2, LIT)
    art.rect(4, 13, 26, 14, (x, y) => y % 4 === 0 || (x + (y >> 2) * 3) % 7 === 0 ? SHADE : STONE)
    art.rect(3, 13, 28, 2, LIT)
    for(const x of [6, 25]){
        art.rect(x, 15, 3, 12, LIT)
        art.rect(x + 2, 15, 1, 12, SHADE)
    }
    art.ellipse(17, 19, 5, 4, DOOR)
    art.rect(12, 19, 10, 8, DOOR)
    for(const x of [13, 15, 18, 20]) art.rect(x, 17, 1, 10, IRON)
    art.rect(2, 27, 30, 3, (x, y) => y === 27 ? LIT : STONE)
    art.ellipse(7, 27, 4, 2, (x, y) => grain(x, y) < 0.7 ? MOSS : STONE)
    art.ellipse(28, 9, 3, 2, (x, y) => grain(x, y) < 0.6 ? MOSS : ROOF)
    return standing(art, [
        "#8a929a", "#b4bcc0", "#5a626a", "#4a4a5a", "#343440", "#6a6460", "#141218", "#4e7038",
    ])
}

/** A torii: its two red pillars, its two lintels. */
function torii() {
    const [RED, LIT, SHADE, CAP, STONE, PLATE] = [0, 1, 2, 3, 4, 5]
    const art = canvas(36, 36)
    for(const x of [7, 26]){
        art.rect(x, 7, 4, 27, RED)
        art.rect(x, 7, 1, 27, LIT)
        art.rect(x + 3, 7, 1, 27, SHADE)
        art.rect(x - 1, 32, 6, 4, STONE)
    }
    art.polygon([[0, 1], [6, 4], [30, 4], [36, 1], [35, 5], [30, 7], [6, 7], [1, 5]], CAP)
    art.rect(4, 7, 28, 2, RED)
    art.rect(3, 13, 30, 3, RED)
    art.rect(3, 15, 30, 1, SHADE)
    art.rect(15, 8, 6, 6, CAP)
    art.rect(16, 9, 4, 4, PLATE)
    return standing(art, ["#c03a28", "#e06048", "#842418", "#2c2428", "#8a8a84", "#e0b848"])
}

/** A giant tun lying on its blocks, its head toward the eye, a tap at its foot. */
function tun() {
    const [WOOD, LIT, SEAM, HOOP, BLOCK, BRASS] = [0, 1, 2, 3, 4, 5]
    const art = canvas(30, 24)
    art.ellipse(15, 8, 13, 8, x => x % 3 === 0 ? SEAM : LIT)
    art.rect(2, 8, 26, 5, x => x % 3 === 0 ? SEAM : WOOD)
    art.line(3, 4, 27, 4, HOOP)
    art.rect(4, 20, 6, 4, BLOCK)
    art.rect(20, 20, 6, 4, BLOCK)
    art.ellipse(15, 13, 11, 10, HOOP)
    art.ellipse(15, 13, 9.5, 8.5, x => x % 4 === 0 ? SEAM : WOOD)
    art.ellipse(15, 13, 6, 5.5, x => x % 4 === 0 ? SEAM : LIT)
    art.ellipse(15, 13, 5, 4.5, x => x % 4 === 0 ? SEAM : WOOD)
    art.rect(14, 18, 2, 4, BRASS)
    art.rect(13, 18, 4, 1, BRASS)
    return standing(art, ["#8a5a30", "#b07c48", "#5a3820", "#4a4a52", "#6e4f30", "#d8a838"])
}

/** A giant cog sunk to its middle, leaning, its hub riveted. */
function cog() {
    const [IRON, LIT, SHADE, HOLE, RUST, BOLT] = [0, 1, 2, 3, 4, 5]
    const art = canvas(36, 24)
    const [cx, cy] = [18, 22]
    for(let tooth = 0; tooth <= 6; tooth++){
        const angle = Math.PI + tooth * Math.PI / 6
        const at = (turn, reach) => {
            return [cx + Math.cos(angle + turn) * reach, cy + Math.sin(angle + turn) * reach * 1.15]
        }
        art.polygon([at(-0.16, 13), at(-0.1, 18), at(0.1, 18), at(0.16, 13)], tooth < 3 ? LIT : SHADE)
    }
    art.ellipse(cx, cy, 15, 17, (x, y) => grain(x >> 1, y >> 1, 7) < 0.18 ? RUST : IRON)
    art.ellipse(cx, cy, 11, 12.5, SHADE)
    art.ellipse(cx, cy, 9, 10.5, HOLE)
    for(const [x, y] of [[8, 15], [18, 11], [28, 15]]) art.line(cx, cy - 2, x, y, IRON, 3)
    art.ellipse(cx, cy, 5, 6, LIT)
    art.ellipse(cx, cy, 2, 2.5, HOLE)
    for(const [x, y] of [[8, 11], [18, 6], [28, 11], [14, 20], [22, 20]]) art.set(x, y, BOLT)
    return standing(art, ["#7a8896", "#a4b0bc", "#4a5560", "#1c2028", "#9a5a30", "#c8a028"])
}

/** A watchtower rising out of the night: crenels around its top, lit slits, its foot lost in the dark. */
function watchtower() {
    const [STONE, LIT, SHADE, DEEP, FLOOR, GLOW, DUSK, NIGHT, FLAG, POLE] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
    const art = canvas(30, 48)
    const courses = (stone, seam) => (x, y) => y % 4 === 0 || (x + (y >> 2) * 3) % 6 === 0 ? seam : stone
    // THE SHAFT, DARKER AS IT GOES DOWN //
    art.rect(7, 14, 16, 18, courses(STONE, SHADE))
    art.rect(18, 14, 5, 18, courses(SHADE, DEEP))
    art.rect(7, 32, 16, 8, courses(DUSK, DEEP))
    art.rect(7, 40, 16, 8, (x, y) => y < 44 && grain(x, y, 11) < 0.4 ? DUSK : NIGHT)
    // THE PLATFORM, SEEN FROM ABOVE //
    art.rect(4, 11, 22, 4, courses(LIT, SHADE))
    art.ellipse(15, 10, 11, 4, FLOOR)
    for(const x of [4, 9, 13, 18, 23]) art.rect(x, x === 4 || x === 23 ? 8 : 11, 3, 3, LIT)
    for(const x of [7, 13, 20]) art.rect(x, 4, 3, 3, STONE)
    for(let x = 5; x < 26; x += 4) art.rect(x, 15, 2, 2, SHADE)
    // SLITS AND FLAG //
    for(const [x, y] of [[11, 19], [15, 27]]) art.rect(x, y, 2, 4, GLOW)
    art.rect(15, 0, 1, 10, POLE)
    art.polygon([[16, 0], [24, 2], [16, 5]], FLAG)
    return standing(art, [
        "#6a6d7c", "#a8abb8", "#4a4d5c", "#2c2f40", "#565a6a", { color: "#ffd36a", light: 0.8 },
        "#343850", "#10141f", "#a83830", "#6e4f30",
    ])
}

export const INLAND = {
    "tour-guet": watchtower(),
    volcan: volcano(),
    "crane-colossal": skull(),
    "cristal-geant": crystal(),
    wagonnet: minecart(),
    mausolee: mausoleum(),
    torii: torii(),
    foudre: tun(),
    engrenage: cog(),
}
