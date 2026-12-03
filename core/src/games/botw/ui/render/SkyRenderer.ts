import { Material, Shader } from "../../../../engine/gpu"
import type { Gpu, Painter } from "../../../../engine/gpu"
import type { Vec3 } from "../../../../engine/math"
import type { Sky } from "../../sim/world/TimeOfDay"
import type { SkyLight } from "./SkyLight"
import { SKY_GLSL } from "./skyShader"

/** How the eye looks at the sky: the same view as the camera of the scene. */
export interface SkyView {
    /** The compass heading of the view, in radians: 0 toward -y, a quarter turn toward +x. */
    readonly yaw: number

    /** How far the view looks down below the horizon, in radians, negative when it looks up. */
    readonly pitch: number

    /** The vertical field of view, in radians. */
    readonly fov: number
}

/**
 * The sky of each pixel, from the direction it looks in: the air, the stars once it is dark, the disc of the
 * sun and its glow or the one of the moon, then the clouds over them all.
 */
const FRAGMENT = `
uniform vec3 uForward;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uEye;
uniform vec3 uSolar;
uniform vec3 uSunDisc;
uniform vec3 uMoon;
uniform float uMoonShown;
uniform float uNight;
${SKY_GLSL}

float stars(vec3 dir){
    vec3 grid = dir * 220.0;
    vec3 cell = floor(grid);
    float seed = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float point = 1.0 - smoothstep(0.2, 0.65, length(fract(grid) - 0.5));
    return step(0.992, seed) * point * (0.35 + 0.65 * fract(seed * 131.7));
}

vec4 shade(vec2 uv, vec4 data){
    vec3 dir = normalize(uForward + uRight * (uv.x * 2.0 - 1.0) + uUp * (1.0 - uv.y * 2.0));
    vec3 color = skyAt(dir);
    float above = smoothstep(-0.012, 0.004, dir.z);
    color += stars(dir) * uNight * smoothstep(0.02, 0.2, dir.z);
    float sun = distance(dir, uSolar);
    color += uSunDisc * (0.22 * exp(-sun * 16.0) + 0.08 * exp(-sun * 4.0)) * above * (1.0 - uNight);
    color = mix(color, uSunDisc, (1.0 - smoothstep(0.019, 0.024, sun)) * above);
    float moon = distance(dir, uMoon);
    color += vec3(0.1, 0.12, 0.18) * exp(-moon * 24.0) * uMoonShown * above;
    color = mix(color, vec3(0.85, 0.88, 0.95), (1.0 - smoothstep(0.015, 0.018, moon)) * uMoonShown * above);
    color = withClouds(color, dir, uEye.xy);
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    return vec4(color + (dither - 0.5) / 255.0, 1.0);
}
`

/**
 * Paints the sky behind the scene, over the whole screen, from the view alone: it turns with the camera.
 */
export class SkyRenderer {

    constructor(gpu: Gpu, light: SkyLight){
        this.#gpu = gpu
        this.#light = light
        this.#shader = Shader.fragment(gpu, FRAGMENT)
        this.#material = new Material(this.#shader)
    }


    /**
     * Paint the sky. The painter must be on a camera in pixel space.
     *
     * @param eye - Where the eye stands in the world, which the clouds are seen from.
     * @param day - Is it the sun that lights the world, rather than the moon?
     */
    public draw(
        painter: Painter, width: number, height: number, view: SkyView, sky: Sky, eye: Vec3, day: boolean,
    ): void {
        const tan = Math.tan(view.fov / 2)
        const wide = tan * width / height
        const cp = Math.cos(view.pitch)
        const sp = Math.sin(view.pitch)
        const sin = Math.sin(view.yaw)
        const cos = Math.cos(view.yaw)
        const night = Math.min(1, Math.max(0, (-sky.solar[2] - 0.02) / 0.18))
        const material = this.#material
        this.#light.apply(material)
        this.#set("uForward", [sin * cp, -cos * cp, -sp])
        this.#set("uRight", [cos * wide, sin * wide, 0])
        this.#set("uUp", [sin * sp * tan, -cos * sp * tan, cp * tan])
        this.#set("uEye", eye)
        this.#set("uSolar", sky.solar)
        this.#set("uSunDisc", this.#light.sunDisc)
        this.#set("uMoon", sky.sun)
        this.#set("uMoonShown", day ? 0 : 1)
        this.#set("uNight", night)
        painter.push()
        painter.setMaterial(material)
        painter.setBlend("copy")
        painter.setDepthTest("always")
        painter.blit(this.#gpu.white)
        painter.pop()
    }

    /** Free the shader. */
    public dispose(): void {
        this.#shader.dispose()
    }


    readonly #gpu: Gpu
    readonly #light: SkyLight
    readonly #shader: Shader
    readonly #material: Material

    /** Set a uniform the compiler may have removed as unused. */
    #set(name: string, value: Parameters<Material["set"]>[1]): void {
        if(this.#material.shader.uniforms.has(name)) this.#material.set(name, value)
    }
}
