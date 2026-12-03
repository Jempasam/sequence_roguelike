// What lies flat at the foot of the landmarks.
import { canvas, grain, lying } from "./canvas.mjs"

/** Rings on the water around what stands in it. */
function rings(width, height, palette) {
    const art = canvas(width, height)
    art.ripple(width / 2, height / 2, width / 2 - 1, height / 2 - 1, 0, 0)
    art.ripple(width / 2, height / 2, width / 2 - 6, height / 2 - 4, 1, 1.5)
    return lying(art, palette)
}

/** A shade, darker in its middle. */
function shade(width, height) {
    const art = canvas(width, height)
    art.ellipse(width / 2, height / 2, width / 2, height / 2, 0)
    art.ellipse(width / 2, height / 2, width / 3, height / 3, 1)
    return lying(art, [{ color: "#0a0806", alpha: 0.25 }, { color: "#0a0806", alpha: 0.45 }])
}

/** A glow, brighter in its middle, speckled. */
function glow(width, height, edge, heart) {
    const art = canvas(width, height)
    art.ellipse(width / 2, height / 2, width / 2, height / 2, (x, y) => grain(x, y) < 0.6 ? 0 : ".")
    art.ellipse(width / 2, height / 2, width / 3, height / 3, (x, y) => grain(x, y, 1) < 0.7 ? 1 : 0)
    return lying(art, [{ color: edge, alpha: 0.5, light: 0.8 }, { color: heart, alpha: 0.75, light: 0.9 }])
}

/** Cracks going out of a point in the ice. */
function cracks() {
    const art = canvas(48, 26)
    for(const [x, y] of [[1, 4], [3, 21], [16, 25], [33, 1], [45, 8], [43, 23], [14, 1]]){
        const [mx, my] = [(24 + x) / 2 + 3, (13 + y) / 2 - 2]
        art.line(24, 13, mx, my, 0)
        art.line(mx, my, x, y, 0)
        art.line(mx, my + 1, x, y + 1, 1)
    }
    return lying(art, ["#4f8aa8", { color: "#e8f8fc", alpha: 0.8 }])
}

/** Petals fallen around. */
function petals() {
    const art = canvas(40, 22)
    art.ellipse(20, 11, 20, 11, (x, y) => grain(x, y, 4) < 0.14 ? grain(x, y, 5) < 0.5 ? 0 : 1 : ".")
    return lying(art, ["#f0a8b8", "#d87890"])
}

const WATER = [{ color: "#8fa878", alpha: 0.55 }, { color: "#b4c898", alpha: 0.75 }]
const FOAM = [{ color: "#e8f8fc", alpha: 0.9 }, { color: "#a8d0e0", alpha: 0.7 }]

export const FEET = {
    rides: rings(42, 24, WATER),
    ecume: rings(46, 20, FOAM),
    "ecume-petite": rings(28, 14, FOAM),
    ombre: shade(36, 20),
    "ombre-ronde": shade(22, 16),
    "ombre-fine": shade(10, 8),
    "lueur-lave": glow(54, 28, "#ff6a18", "#ffc040"),
    braises: glow(22, 16, "#ff4010", "#ffa030"),
    "lueur-bleue": glow(14, 12, "#3a90b8", "#68d8e8"),
    felures: cracks(),
    petales: petals(),
}
