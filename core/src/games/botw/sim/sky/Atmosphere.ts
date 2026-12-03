/** Red, green and blue, in linear light. */
export type Radiance = [number, number, number]

/** The radius of the planet and of the top of its air, in kilometres. */
const GROUND = 6360
const TOP = 6460

/** How high above the ground the eye looking at the sky stands, in kilometres. */
const OBSERVER = 0.2

/** The air molecules: what they scatter per kilometre at the ground, and the height over which they thin. */
const RAYLEIGH: Radiance = [0.005802, 0.013558, 0.0331]
const RAYLEIGH_HEIGHT = 8

/** The haze: what it scatters and takes away per kilometre at the ground, its height and its forward lobe. */
const MIE_SCATTERING = 0.003996
const MIE_EXTINCTION = 0.00444
const MIE_HEIGHT = 1.2
const MIE_LOBE = 0.78

/** The ozone, which only absorbs, in a layer around its middle height. */
const OZONE: Radiance = [0.00065, 0.001881, 0.000085]
const OZONE_MIDDLE = 25
const OZONE_HALF_WIDTH = 15

/** The light of the sun above the air, in the unit of the radiance returned. */
const SUN_INTENSITY = 20

/** The steps along a ray of sight, and along a ray toward the sun. */
const VIEW_STEPS = 24
const SUN_STEPS = 40

/** The table of the transmittance toward the sun: so many heights, and cosines of the angle to the zenith. */
const HEIGHTS = 32
const COSINES = 128

/** The lowest cosine of the table: below it, the planet hides the sun from every height of the air. */
const LOWEST_COSINE = -0.35

/**
 * The air of the planet, lit by the sun: what color comes from a direction of the sky.
 *
 * @remarks
 * Light is scattered once, by the molecules (the blue of the day), by the haze (the glow around the sun) and
 * dimmed by the ozone. The shadow of the planet is taken into account, so the twilight comes out on its own.
 * Directions are given by angles in radians: the elevation above the horizon, and the azimuth from the one of
 * the sun.
 */
export class Atmosphere {

    constructor(){
        const depth: Radiance = [0, 0, 0]
        for(let i = 0; i < HEIGHTS; i++){
            const height = heightOfRow(i)
            for(let j = 0; j < COSINES; j++){
                const cosine = LOWEST_COSINE + (1 - LOWEST_COSINE) * j / (COSINES - 1)
                const radius = GROUND + height
                const at = (i * COSINES + j) * 3
                if(hitsGround(radius, cosine)) continue
                const step = distanceToTop(radius, cosine) / SUN_STEPS
                depth.fill(0)
                for(let k = 0; k < SUN_STEPS; k++){
                    const t = (k + 0.5) * step
                    const h = Math.sqrt(radius * radius + t * t + 2 * radius * t * cosine) - GROUND
                    addExtinction(depth, h, step)
                }
                for(let c = 0; c < 3; c++) this.#table[at + c] = Math.exp(-depth[c])
            }
        }
    }


    /** The share of the light of the sun reaching the eye, by channel: the color of its disc. */
    public transmittance(sunElevation: number, out: Radiance = [0, 0, 0]): Radiance {
        this.#toward(OBSERVER, Math.sin(sunElevation), out)
        return out
    }

    /**
     * The light coming from a direction of the sky. A direction below the horizon gets the horizon.
     *
     * @param azimuth - The angle around the vertical from the azimuth of the sun.
     */
    public radiance(
        elevation: number, azimuth: number, sunElevation: number, out: Radiance = [0, 0, 0],
    ): Radiance {
        const up = Math.sin(Math.max(0, elevation))
        const flat = Math.cos(Math.max(0, elevation))
        const dx = flat * Math.cos(azimuth)
        const dy = flat * Math.sin(azimuth)
        const sx = Math.cos(sunElevation)
        const sz = Math.sin(sunElevation)
        const cosine = dx * sx + up * sz
        const rayleighPhase = 3 / (16 * Math.PI) * (1 + cosine * cosine)
        const g = MIE_LOBE
        const miePhase = 3 / (8 * Math.PI) * (1 - g * g) * (1 + cosine * cosine)
            / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * cosine, 1.5))

        const radius = GROUND + OBSERVER
        const length = distanceToTop(radius, up)
        const depth = this.#depth
        const light = this.#light
        depth.fill(0)
        out.fill(0)
        for(let i = 0; i < VIEW_STEPS; i++){
            // The steps lengthen with the distance: the air near the eye is the thickest.
            const from = length * (i / VIEW_STEPS) ** 2
            const to = length * ((i + 1) / VIEW_STEPS) ** 2
            const step = to - from
            const t = (from + to) / 2
            const x = dx * t
            const y = dy * t
            const z = radius + up * t
            const distance = Math.sqrt(x * x + y * y + z * z)
            const height = distance - GROUND
            this.#toward(height, (x * sx + z * sz) / distance, light)
            const molecules = Math.exp(-height / RAYLEIGH_HEIGHT)
            const haze = Math.exp(-height / MIE_HEIGHT)
            addExtinction(depth, height, step / 2)
            for(let c = 0; c < 3; c++){
                const scattered = RAYLEIGH[c] * molecules * rayleighPhase + MIE_SCATTERING * haze * miePhase
                out[c] += light[c] * scattered * Math.exp(-depth[c]) * step * SUN_INTENSITY
            }
            addExtinction(depth, height, step / 2)
        }
        return out
    }


    readonly #table = new Float32Array(HEIGHTS * COSINES * 3)
    readonly #depth: Radiance = [0, 0, 0]
    readonly #light: Radiance = [0, 0, 0]

    /** Read the table of the transmittance, between its four nearest values. */
    #toward(height: number, cosine: number, out: Radiance): void {
        const row = Math.sqrt(clamp(height / (TOP - GROUND), 0, 1)) * (HEIGHTS - 1)
        const column = clamp((cosine - LOWEST_COSINE) / (1 - LOWEST_COSINE), 0, 1) * (COSINES - 1)
        const i = Math.min(HEIGHTS - 2, Math.floor(row))
        const j = Math.min(COSINES - 2, Math.floor(column))
        const fi = row - i
        const fj = column - j
        const table = this.#table
        const at = (i * COSINES + j) * 3
        const next = at + COSINES * 3
        for(let c = 0; c < 3; c++){
            const low = table[at + c] + (table[at + 3 + c] - table[at + c]) * fj
            const high = table[next + c] + (table[next + 3 + c] - table[next + c]) * fj
            out[c] = low + (high - low) * fi
        }
    }
}

/** The height of a row of the table, in kilometres: the rows are closer near the ground. */
function heightOfRow(row: number): number {
    return (row / (HEIGHTS - 1)) ** 2 * (TOP - GROUND)
}

/** Does a ray from a distance to the center of the planet, at a cosine to the zenith, run into the ground? */
function hitsGround(radius: number, cosine: number): boolean {
    return cosine < 0 && radius * radius * (cosine * cosine - 1) + GROUND * GROUND > 0
}

function distanceToTop(radius: number, cosine: number): number {
    return -radius * cosine + Math.sqrt(Math.max(0, radius * radius * (cosine * cosine - 1) + TOP * TOP))
}

/** Add to an optical depth what a length of air at a height takes away. */
function addExtinction(depth: Radiance, height: number, length: number): void {
    const molecules = Math.exp(-Math.max(0, height) / RAYLEIGH_HEIGHT)
    const haze = Math.exp(-Math.max(0, height) / MIE_HEIGHT) * MIE_EXTINCTION
    const ozone = Math.max(0, 1 - Math.abs(height - OZONE_MIDDLE) / OZONE_HALF_WIDTH)
    for(let c = 0; c < 3; c++) depth[c] += (RAYLEIGH[c] * molecules + haze + OZONE[c] * ozone) * length
}

function clamp(value: number, low: number, high: number): number {
    return value < low ? low : value > high ? high : value
}
