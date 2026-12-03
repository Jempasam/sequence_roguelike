// What the landmarks are painted with: a grid of materials, 12 pixels a meter.

/** Is a point within a polygon, by its corners? */
function within(corners, x, y) {
    let inside = false
    corners.forEach(([ax, ay], index) => {
        const [bx, by] = corners[(index + 1) % corners.length]
        if((ay > y) !== (by > y) && x < ax + (y - ay) / (by - ay) * (bx - ax)) inside = !inside
    })
    return inside
}

/** A canvas of materials, empty: what paints it takes the index of a color of the palette, or gives it. */
export function canvas(width, height) {
    const pixels = Array.from({ length: height }, () => Array(width).fill("."))
    const set = (x, y, color) => {
        const [column, row] = [Math.floor(x), Math.floor(y)]
        if(column >= 0 && column < width && row >= 0 && row < height) pixels[row][column] = String(color)
    }
    /** Every pixel of a box whose middle a test holds. */
    const fill = (left, top, right, bottom, color, holds = () => true) => {
        for(let y = Math.floor(top); y < bottom; y++){
            for(let x = Math.floor(left); x < right; x++){
                if(holds(x + 0.5, y + 0.5)) set(x, y, typeof color === "function" ? color(x, y) : color)
            }
        }
    }
    return {
        set,
        rect: (x, y, w, h, color) => fill(x, y, x + w, y + h, color),
        polygon: (corners, color) => {
            const across = corners.map(([x]) => x)
            const down = corners.map(([, y]) => y)
            const holds = (x, y) => within(corners, x, y)
            fill(Math.min(...across), Math.min(...down), Math.max(...across), Math.max(...down), color, holds)
        },
        ellipse: (cx, cy, rx, ry, color) => {
            const holds = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
            fill(cx - rx, cy - ry, cx + rx, cy + ry, color, holds)
        },
        /** A line of a thickness from a point to another. */
        line: (ax, ay, bx, by, color, thick = 1) => {
            const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2))
            for(let step = 0; step <= steps; step++){
                const x = ax + (bx - ax) * step / steps
                const y = ay + (by - ay) * step / steps
                for(let aside = 0; aside < thick; aside++){
                    if(Math.abs(bx - ax) > Math.abs(by - ay)) set(x, y + aside, color)
                    else set(x + aside, y, color)
                }
            }
        },
        /** The edge of an ellipse, broken here and there. */
        ripple: (cx, cy, rx, ry, color, broken) => {
            for(let step = 0; step < 160; step++){
                const angle = step / 160 * 2 * Math.PI
                if(Math.floor(step / 8 + broken) % 3 === 0) continue
                set(cx + rx * Math.cos(angle), cy + ry * Math.sin(angle), color)
            }
        },
        rows: () => pixels.map(row => row.join("")),
    }
}

/** A number from 0 to 1 a pixel always gives. */
export function grain(x, y, seed = 0) {
    let hash = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

/** A landmark standing, of a canvas and its palette. */
export const standing = (art, palette) => ({ stands: true, palette, rows: art.rows() })

/** What lies flat at the foot of a landmark. */
export const lying = (art, palette) => ({ stands: false, palette, rows: art.rows() })
