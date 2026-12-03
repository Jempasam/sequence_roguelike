import { Atmosphere } from "./Atmosphere"
import type { Radiance } from "./Atmosphere"

/** The columns of the map: azimuths from the sun, from 0 to a half turn, the other side being its mirror. */
export const SKY_AZIMUTHS = 48

/** The rows of the map: elevations from the horizon to the zenith, closer near the horizon. */
export const SKY_ELEVATIONS = 64

/** How far the sun moves before the map is painted again, in radians. */
const STILL = 0.5 * Math.PI / 180

/** A move of the sun past which the map is painted again at once, in radians: the hour jumped. */
const JUMP = 5 * Math.PI / 180

/** The color of the night, added to the light of the air, in sRGB. */
const NIGHT_HORIZON: Radiance = [0.05, 0.07, 0.14]
const NIGHT_ZENITH: Radiance = [0.01, 0.015, 0.05]

/** The pixels of a map of the sky: RGBA8, a row by elevation. */
export interface SkyPixels {
    readonly width: number
    readonly height: number
    readonly data: Uint8Array
}

/**
 * The colors of the whole sky for a height of the sun, ready to be shown: tone mapped as the scene is, in
 * sRGB.
 *
 * @remarks
 * The texel of column `i` and row `j` looks at the azimuth `i / (SKY_AZIMUTHS - 1)` half turns from the sun,
 * and at the elevation `(j / (SKY_ELEVATIONS - 1))²` quarter turns. The map is painted a few rows at a time
 * in the back, and shown once whole.
 */
export class SkyMap {

    /** The map as last painted whole. */
    public readonly pixels: SkyPixels = {
        width: SKY_AZIMUTHS, height: SKY_ELEVATIONS, data: new Uint8Array(SKY_AZIMUTHS * SKY_ELEVATIONS * 4),
    }

    constructor(
        /** The air the sky is made of. */
        public readonly atmosphere: Atmosphere = new Atmosphere(),
    ){}


    /**
     * Go on painting the sky for a sun at an elevation, in radians. The first map, and the one after a jump
     * of the sun, are painted whole at once.
     *
     * @param rows - How many rows are painted at most.
     * @returns Did {@link SkyMap.pixels} change?
     */
    public advance(sunElevation: number, rows: number): boolean {
        const move = Math.abs(sunElevation - this.#shown)
        if(Number.isNaN(move) || move > JUMP){
            this.complete(sunElevation)
            return true
        }
        if(this.#painting === null){
            if(move < STILL) return false
            this.#painting = sunElevation
            this.#row = 0
        }
        const end = Math.min(SKY_ELEVATIONS, this.#row + rows)
        while(this.#row < end) this.#paint(this.#row++, this.#painting)
        if(this.#row < SKY_ELEVATIONS) return false
        this.#show(this.#painting)
        return true
    }

    /** Paint the whole map at once. */
    public complete(sunElevation: number): void {
        for(let row = 0; row < SKY_ELEVATIONS; row++) this.#paint(row, sunElevation)
        this.#show(sunElevation)
    }


    readonly #back = new Uint8Array(SKY_AZIMUTHS * SKY_ELEVATIONS * 4)
    readonly #radiance: Radiance = [0, 0, 0]
    #shown = NaN
    #painting: number | null = null
    #row = 0

    #show(sunElevation: number): void {
        this.pixels.data.set(this.#back)
        this.#shown = sunElevation
        this.#painting = null
    }

    #paint(row: number, sunElevation: number): void {
        const t = row / (SKY_ELEVATIONS - 1)
        const elevation = t * t * Math.PI / 2
        for(let column = 0; column < SKY_AZIMUTHS; column++){
            const azimuth = column / (SKY_AZIMUTHS - 1) * Math.PI
            const light = this.atmosphere.radiance(elevation, azimuth, sunElevation, this.#radiance)
            const at = (row * SKY_AZIMUTHS + column) * 4
            for(let c = 0; c < 3; c++){
                const day = displayOf(light[c])
                const night = NIGHT_HORIZON[c] + (NIGHT_ZENITH[c] - NIGHT_HORIZON[c]) * t
                this.#back[at + c] = Math.round((day + night * (1 - day)) * 255)
            }
            this.#back[at + 3] = 255
        }
    }
}

/** Linear light as it is shown: the tone curve of the materials of the world, then sRGB. */
export function displayOf(x: number): number {
    const mapped = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14)
    return Math.sqrt(Math.min(1, Math.max(0, mapped)))
}
