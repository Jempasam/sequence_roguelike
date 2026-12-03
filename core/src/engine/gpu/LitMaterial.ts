import { Color, Vec3 } from "../math"

import type { Gpu } from "./Gpu"
import { Material } from "./Material"
import { Shader } from "./Shader"

/**
 * The light of a 3D scene, in the world of the engine, where `z` is the height.
 *
 * @remarks
 * A sun, a sky and a ground. The sun lights the faces turned toward it. What it does not light gets the
 * color of the sky on the faces turned up, and of the ground on those turned down, blended in between.
 * The fog takes the distance to the eye: `fog = 1 - exp(-(distance × fogDensity)²)`, so the scene stays
 * clear near the eye and melts into `fogColor` toward the limit of the view.
 */
export class Lighting {


    /** The unit direction toward the sun. */
    public readonly sunDirection = new Vec3(0.4, -0.5, 0.75).normalize()

    /** The color the sun adds to a face turned straight toward it. */
    public readonly sunColor = new Color(1, 0.93, 0.78)

    /** The color of the unlit faces turned up. */
    public readonly skyColor = new Color(0.42, 0.55, 0.78)

    /** The color of the unlit faces turned down. */
    public readonly groundColor = new Color(0.28, 0.25, 0.2)

    /** The color the distance melts into: the one of the horizon. */
    public readonly fogColor = new Color(0.72, 0.82, 0.92)

    /** How fast the fog thickens, per world unit of distance. */
    public fogDensity = 0.004

    /**
     * How many steps the light on a face takes between dark and lit: a painted look. Below 1, the light is
     * continuous.
     */
    public bands = 3
}

/** The vertex stage: it hands the fragment the normal, the color and the distance to the eye. */
const VERTEX = `
uniform vec3 uCameraPos;
varying vec3 vAlbedo;
varying vec3 vNormal;
varying float vDistance;

void main(){
    vec4 world = uModel * vec4(aPosition, 1.0);
    gl_Position = uViewProjection * world;
    vUV = aUV / uTextureSize;
    vColor = vec4(1.0);
    vData = aData;
    vAlbedo = aColor.rgb;
    vNormal = (uModel * vec4(aData.xyz, 0.0)).xyz;
    vDistance = distance(world.xyz, uCameraPos);
    gl_PointSize = uPointSize;
}
`

/**
 * The fragment stage. The color of the vertices is the albedo, kept apart in `vAlbedo`, so the light and the
 * fog are applied to it before the shared steps of the engine, which then find a white `vColor`.
 */
const FRAGMENT = `
uniform vec3 uSunDirection;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uBands;
varying vec3 vAlbedo;
varying vec3 vNormal;
varying float vDistance;

float paint(float diffuse){
    float t = diffuse * uBands;
    return (floor(t) + smoothstep(0.35, 0.65, fract(t))) / uBands;
}

vec4 shade(vec2 uv, vec4 data){
    vec3 n = normalize(vNormal);
    float diffuse = max(dot(n, uSunDirection), 0.0);
    if(uBands >= 1.0) diffuse = paint(diffuse);
    vec3 ambient = mix(uGroundColor, uSkyColor, n.z * 0.5 + 0.5);
    vec3 lit = vAlbedo * (ambient + uSunColor * diffuse);
    float scaled = vDistance * uFogDensity;
    float fog = 1.0 - exp(-scaled * scaled);
    return vec4(mix(lit, uFogColor, fog), 1.0);
}
`

/** The values being sent to a material, so setting the light allocates nothing. */
const TRIPLE = [0, 0, 0]

/**
 * A material drawing lit, fogged surfaces from the normals and colors of a {@link MeshBuilder}: give it the
 * light with {@link setLighting} before the frame is drawn.
 */
export function createLitMaterial(gpu: Gpu): Material {
    const shader = new Shader(gpu, { fragment: FRAGMENT, vertex: VERTEX, layout: "floats" })
    return new Material(shader)
}

/**
 * Give a lit material the light of the frame and the position of the eye, which the fog measures from.
 *
 * @throws {@link Error} When the material is not one of {@link createLitMaterial}.
 */
export function setLighting(material: Material, lighting: Lighting, eye: Vec3): void {
    material.set("uSunDirection", lighting.sunDirection)
    material.set("uSunColor", rgb(lighting.sunColor))
    material.set("uSkyColor", rgb(lighting.skyColor))
    material.set("uGroundColor", rgb(lighting.groundColor))
    material.set("uFogColor", rgb(lighting.fogColor))
    material.set("uFogDensity", lighting.fogDensity)
    material.set("uBands", lighting.bands)
    material.set("uCameraPos", eye)
}

function rgb(color: Color): number[] {
    TRIPLE[0] = color.r
    TRIPLE[1] = color.g
    TRIPLE[2] = color.b
    return TRIPLE
}
