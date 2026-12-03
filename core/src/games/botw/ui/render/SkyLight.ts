import { SURFACE_SAMPLING, Texture } from "../../../../engine/gpu"
import type { Gpu, Material, Sampling } from "../../../../engine/gpu"
import { SkyMap } from "../../sim/sky/SkyMap"
import type { Radiance } from "../../sim/sky/Atmosphere"
import { MORNING, TimeOfDay, emptySky } from "../../sim/world/TimeOfDay"
import type { Sky } from "../../sim/world/TimeOfDay"
import { paintClouds } from "../textures/clouds"
import { CLOUD_TILE } from "./skyShader"

/** How many rows of the map of the sky are painted each frame, while the sun moves. */
const ROWS_PER_FRAME = 8

/** The wind that carries the clouds, in metres per second. */
const WIND: readonly [number, number] = [11, 4]

/** How far toward the light the clouds look for what shades them, in metres. */
const SHADE_REACH = 380

const MAP_SAMPLING: Sampling = { filter: "linear", wrap: "clamp", mipmaps: false }

/**
 * The sky of a frame on the GPU: the map of its colors, the noise of its clouds, and the values a material
 * needs to show them, through {@link SkyLight.apply}.
 */
export class SkyLight {

    /** The colors of the clear sky. */
    public readonly map = new SkyMap()

    /** The color of the disc of the sun, dimmed and reddened by the air near the horizon. */
    public readonly sunDisc: [number, number, number] = [1, 1, 1]

    constructor(gpu: Gpu, seed: number){
        const { width, height } = this.map.pixels
        this.#sky = new Texture(gpu, width, height, MAP_SAMPLING)
        this.#clouds = Texture.fromPixels(gpu, paintClouds(seed), SURFACE_SAMPLING)
        this.update(new TimeOfDay(MORNING).skyInto(emptySky()), 0)
    }


    /**
     * Follow the sky of the hour.
     *
     * @param clock - The time, in seconds, which the wind carries the clouds by.
     */
    public update(sky: Sky, clock: number): void {
        const [sx, sy, sz] = sky.solar
        const elevation = Math.asin(Math.min(1, Math.max(-1, sz)))
        if(this.map.advance(elevation, ROWS_PER_FRAME)) this.#sky.write(0, 0, this.map.pixels)
        const flat = Math.hypot(sx, sy)
        this.#heading[0] = sx / flat
        this.#heading[1] = sy / flat
        this.#offset[0] = (clock * WIND[0]) % CLOUD_TILE
        this.#offset[1] = (clock * WIND[1]) % CLOUD_TILE
        this.#toSun[0] = sky.sun[0] * SHADE_REACH
        this.#toSun[1] = sky.sun[1] * SHADE_REACH
        const day = 0.5 + 0.5 * Math.min(1, Math.max(0, (sz + 0.1) / 0.3))
        for(let c = 0; c < 3; c++){
            this.#lit[c] = Math.min(1, sky.sunColor[c] * 0.72 + sky.skyColor[c] * 0.4) * day
            this.#shade[c] = (sky.skyColor[c] * 0.6 + sky.fogColor[c] * 0.2) * day
        }
        const reaching = this.map.atmosphere.transmittance(elevation, this.#reaching)
        this.sunDisc[0] = Math.pow(reaching[0], 0.35)
        this.sunDisc[1] = Math.pow(reaching[1], 0.35) * 0.98
        this.sunDisc[2] = Math.pow(reaching[2], 0.35) * 0.92
    }

    /** Give a material showing the sky its textures and values; a uniform it does not use is skipped. */
    public apply(material: Material): void {
        const values = [
            ["uSkyMap", this.#sky], ["uCloudNoise", this.#clouds], ["uSunHeading", this.#heading],
            ["uCloudOffset", this.#offset], ["uCloudSun", this.#toSun], ["uCloudLight", this.#lit],
            ["uCloudShade", this.#shade],
        ] as const
        for(const [name, value] of values){
            if(material.shader.uniforms.has(name)) material.set(name, value)
        }
    }

    /** Free the textures. */
    public dispose(): void {
        this.#sky.dispose()
        this.#clouds.dispose()
    }


    readonly #sky: Texture
    readonly #clouds: Texture
    readonly #heading: [number, number] = [1, 0]
    readonly #offset: [number, number] = [0, 0]
    readonly #toSun: [number, number] = [0, 0]
    readonly #lit: [number, number, number] = [1, 1, 1]
    readonly #shade: [number, number, number] = [0.5, 0.5, 0.5]
    readonly #reaching: Radiance = [0, 0, 0]
}
