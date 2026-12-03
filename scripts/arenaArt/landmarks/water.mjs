// The landmarks of the swamp, the harbor and the ice. Each is seen from a little above: its roof or its deck
// shows its top.
import { canvas, grain, standing } from "./canvas.mjs"

/** A hut on stilts under thatch, a lantern at its side. */
function stiltHut() {
    const [WOOD, DARK, PLANK, THATCH, STRAW, SHADOW, LIGHT, DOOR] = [0, 1, 2, 3, 4, 5, 6, 7]
    const art = canvas(36, 36)
    // STILTS AND THEIR BRACE //
    for(const x of [6, 14, 22, 29]){
        art.rect(x, 26, 2, 9, WOOD)
        art.rect(x + 1, 26, 1, 9, DARK)
    }
    for(let step = 0; step < 8; step++) art.set(8 + step * 2, 33 - step, DARK)
    // DECK //
    art.polygon([[5, 23], [31, 23], [33, 27], [3, 27]], x => x % 4 === 0 ? WOOD : PLANK)
    art.rect(3, 27, 30, 2, DARK)
    // WALLS //
    art.rect(8, 15, 20, 10, x => x % 3 === 0 ? DARK : WOOD)
    art.rect(8, 15, 20, 2, DARK)
    art.rect(11, 18, 5, 7, DOOR)
    art.rect(10, 17, 7, 1, PLANK)
    art.rect(20, 18, 5, 4, DOOR)
    art.rect(21, 19, 3, 2, LIGHT)
    // ROOF //
    const straw = (x, y) => (x * 3 + y * 5) % 7 < 2 ? STRAW : THATCH
    art.polygon([[13, 3], [23, 3], [34, 17], [2, 17]], straw)
    art.polygon([[23, 3], [34, 17], [27, 17]], (x, y) => (x + y) % 3 === 0 ? THATCH : SHADOW)
    art.rect(13, 2, 11, 2, SHADOW)
    for(let x = 2; x < 34; x += 3) art.rect(x, 17, 2, 1, SHADOW)
    // LANTERN AND LADDER //
    art.rect(30, 18, 1, 2, DARK)
    art.rect(29, 20, 3, 3, LIGHT)
    for(let y = 28; y < 35; y += 2) art.rect(17, y, 4, 1, PLANK)
    return standing(art, [
        "#6e4f30", "#43301f", "#9a7348", "#a38a42", "#c9b266", "#6f5a30",
        { color: "#ffd36a", light: 0.8 }, "#241a14",
    ])
}

/** A crooked hut of a witch, its window green, its chimney smoking. */
function witchHut() {
    const [WALL, BEAM, TILE, DARK, GLOW, DOOR, SMOKE] = [0, 1, 2, 3, 4, 5, 6]
    const art = canvas(26, 26)
    art.polygon([[5, 14], [21, 13], [20, 25], [6, 25]], (x, y) => grain(x, y) < 0.15 ? BEAM : WALL)
    art.line(5, 14, 6, 24, BEAM)
    art.line(20, 13, 19, 24, BEAM)
    art.line(6, 19, 20, 18, BEAM)
    art.rect(8, 19, 5, 6, DOOR)
    art.ellipse(16.5, 17, 2.5, 2.5, BEAM)
    art.ellipse(16.5, 17, 1.6, 1.6, GLOW)
    art.rect(18, 4, 3, 7, BEAM)
    for(const [x, y] of [[20, 3], [21, 1], [22, 2], [23, 0]]) art.set(x, y, SMOKE)
    const slate = (x, y) => y % 3 === 0 || (x + y) % 7 === 0 ? DARK : TILE
    art.polygon([[8, 1], [12, 3], [24, 15], [1, 16]], slate)
    art.line(1, 15, 23, 14, DARK)
    return standing(art, [
        "#5a5a48", "#33281e", "#5c4470", "#392848", { color: "#8cff6a", light: 0.9 }, "#1c140e",
        { color: "#c8d0c0", alpha: 0.6 },
    ])
}

/** A sailing ship moored, its sails furled, a flag at its mast. */
function sailboat() {
    const [HULL, DARK, DECK, RAIL, SAIL, FOLD, ROPE, FLAG, PORT] = [0, 1, 2, 3, 4, 5, 6, 7, 8]
    const art = canvas(42, 42)
    // RIGGING //
    art.line(20, 3, 3, 29, ROPE)
    art.line(20, 3, 39, 29, ROPE)
    // DECK, THEN HULL //
    art.polygon([[3, 30], [10, 26], [33, 26], [40, 29], [33, 32], [9, 32]], x => x % 3 === 0 ? RAIL : DECK)
    art.polygon([[2, 29], [9, 32], [33, 32], [40, 28], [36, 39], [30, 41], [11, 41], [6, 37]], HULL)
    for(const y of [34, 37]) art.line(6, y, 36, y, DARK)
    art.line(2, 29, 9, 32, RAIL)
    art.line(9, 32, 33, 32, RAIL, 2)
    art.line(33, 32, 40, 28, RAIL)
    for(const x of [13, 20, 27]) art.rect(x, 35, 2, 2, PORT)
    // CASTLE AT THE STERN //
    art.rect(5, 22, 9, 8, HULL)
    art.rect(5, 21, 9, 2, DECK)
    art.rect(7, 25, 2, 2, PORT)
    // MAST, YARDS AND SAILS //
    art.rect(20, 3, 2, 26, DARK)
    for(const [y, half] of [[9, 10], [18, 13]]){
        art.rect(21 - half, y, 2 * half, 1, DARK)
        art.rect(22 - half, y + 1, 2 * half - 2, 3, x => x % 5 === 0 ? ROPE : x % 3 === 0 ? FOLD : SAIL)
    }
    art.polygon([[22, 1], [31, 3], [22, 6]], FLAG)
    return standing(art, [
        "#7a4f2a", "#43301f", "#b08a58", "#c9a56a", "#e8e0c8", "#b8ae94", "#8c7a5a", "#a83830",
        { color: "#ffd36a", light: 0.6 },
    ])
}

/** A rowing boat, its two oars out. */
function rowboat() {
    const [HULL, DARK, INSIDE, BENCH, OAR] = [0, 1, 2, 3, 4]
    const art = canvas(24, 14)
    art.polygon([[1, 5], [6, 3], [18, 3], [23, 5], [20, 11], [16, 13], [7, 13], [3, 10]], HULL)
    art.ellipse(12, 6, 9, 2.8, INSIDE)
    art.rect(8, 4, 2, 5, BENCH)
    art.rect(14, 4, 2, 5, BENCH)
    art.line(4, 11, 20, 11, DARK)
    art.line(9, 6, 2, 1, OAR)
    art.line(15, 6, 22, 12, OAR)
    art.rect(1, 0, 2, 2, OAR)
    art.rect(21, 11, 2, 2, OAR)
    return standing(art, ["#8a5a30", "#4a3220", "#5a3a22", "#c29a63", "#c9a56a"])
}

/** A mast of a galleon: its two yards, their sails furled, a crow's nest at its head. */
function mast() {
    const [POLE, DARK, SAIL, FOLD, ROPE, FLAG] = [0, 1, 2, 3, 4, 5]
    const art = canvas(19, 42)
    art.line(9, 2, 1, 38, ROPE)
    art.line(10, 2, 17, 38, ROPE)
    art.rect(8, 3, 3, 39, POLE)
    art.rect(10, 3, 1, 39, DARK)
    for(const [y, half] of [[14, 7], [26, 9]]){
        art.rect(9 - half, y, 2 * half + 1, 2, DARK)
        art.rect(10 - half, y + 2, 2 * half - 1, 3, x => x % 4 === 0 ? ROPE : x % 3 === 0 ? FOLD : SAIL)
    }
    art.ellipse(9.5, 8, 5, 2.5, DARK)
    art.rect(5, 8, 9, 3, x => x % 2 === 0 ? POLE : DARK)
    art.polygon([[11, 0], [18, 2], [11, 4]], FLAG)
    art.rect(7, 39, 5, 3, DARK)
    return standing(art, ["#8a6038", "#43301f", "#e8e0c8", "#b8ae94", "#8c7a5a", "#a83830"])
}

/** A wreck caught in the ice, leaning, its masts frosted, one broken. */
function icebound() {
    const [HULL, DARK, DECK, FROST, ICE, DEEP, ROPE, SHEET] = [0, 1, 2, 3, 4, 5, 6, 7]
    const art = canvas(42, 36)
    art.line(17, 2, 3, 22, ROPE)
    art.line(17, 2, 36, 18, ROPE)
    art.polygon([[3, 22], [12, 18], [38, 15], [40, 19], [31, 24], [9, 28]], x => x % 3 === 0 ? DARK : DECK)
    art.polygon([[3, 22], [9, 28], [31, 24], [40, 19], [36, 29], [30, 32], [10, 33]], HULL)
    art.line(5, 25, 38, 20, DARK)
    art.line(7, 29, 36, 25, DARK)
    art.polygon([[18, 22], [23, 21], [22, 28], [19, 26]], DARK)
    art.line(19, 22, 16, 2, DARK, 2)
    art.line(9, 8, 27, 5, DARK)
    art.polygon([[10, 9], [26, 6], [23, 13], [20, 11], [16, 15], [14, 11]], SHEET)
    art.line(29, 18, 31, 9, DARK, 2)
    art.line(9, 7, 27, 4, FROST)
    art.line(3, 21, 38, 14, FROST)
    for(const [x, y] of [[11, 9], [14, 8], [24, 7], [8, 22], [35, 16]]) art.line(x, y, x, y + 2, ICE)
    // THE ICE HOLDING IT //
    art.polygon([[1, 36], [4, 28], [9, 32], [13, 29], [17, 36]], x => x < 7 ? ICE : DEEP)
    art.polygon([[22, 36], [28, 29], [31, 32], [36, 25], [41, 36]], x => x < 33 ? ICE : DEEP)
    art.rect(1, 34, 41, 2, (x, y) => grain(x, y) < 0.5 ? FROST : ICE)
    return standing(art, [
        "#5a4a40", "#33281e", "#8a7460", "#f4fcff", "#b8e0f0", "#7ab4d0", "#9aa8b0",
        { color: "#d8e0e4", alpha: 0.9 },
    ])
}

export const WATERSIDE = {
    "cabane-pilotis": stiltHut(),
    "hutte-sorciere": witchHut(),
    voilier: sailboat(),
    chaloupe: rowboat(),
    mat: mast(),
    "navire-glaces": icebound(),
}
