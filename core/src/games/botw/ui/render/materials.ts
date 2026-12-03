import { BILLBOARD_GLSL, Material, Shader, SURFACE_SAMPLING, Texture } from "../../../../engine/gpu"
import type { Gpu, Lighting } from "../../../../engine/gpu"
import { cutoutMipmaps, normalMipmaps } from "../../../../engine/image"
import type { PixelData } from "../../../../engine/image"
import type { Vec3 } from "../../../../engine/math"
import {
    bakeImpostors, crownColor, IMPOSTOR_FRAME, IMPOSTOR_FRAMES, IMPOSTOR_INSET, IMPOSTOR_SIZE, IMPOSTOR_VIEWS,
} from "../models/impostors"
import type { ImpostorBounds } from "../models/impostors"
import { CANOPY_METRES, paintCanopy } from "../textures/canopy"
import { TOWN_ATLAS_HEIGHT, TOWN_ATLAS_WIDTH, TOWN_FRAME, TOWN_INSET, TOWN_ROW } from "./townAtlas"
import { ATLAS_CELL, ATLAS_CONTENT, ATLAS_PAD, ATLAS_SIZE, ATLAS_TILES, paintAtlas } from "../textures/MaterialAtlas"
import { MATERIALS, surfaceOf } from "../textures/patterns"
import { SkyLight } from "./SkyLight"
import { SKY_GLSL } from "./skyShader"

/**
 * The vertex stage of every material of the world: it hands the fragment the place in the world, the
 * normal, the coordinates of the texture and the color of the vertex.
 *
 * With `uWind`, a surface whose fourth component of `aData` is negative sways in the wind: foliage.
 */
const VERTEX = `
uniform float uTime;
uniform float uWind;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vTex;
varying vec4 vTint;

void main(){
    vec4 world = uModel * vec4(aPosition, 1.0);
    float sway = aData.w < -0.5 ? uWind : 0.0;
    world.x += sway * sin(uTime * 1.7 + world.x * 0.35 + world.y * 0.2) * 0.12;
    world.y += sway * cos(uTime * 1.3 + world.y * 0.31) * 0.08;
    gl_Position = uViewProjection * world;
    vWorld = world.xyz;
    vNormal = (uModel * vec4(aData.xyz, 0.0)).xyz;
    vTex = aUV;
    vTint = aColor;
    vUV = vec2(0.0);
    vColor = vec4(1.0);
    vData = aData;
    gl_PointSize = uPointSize;
}
`

/**
 * What every fragment stage shares: reading the atlas, the light under the clouds, the haze of the color of
 * the sky behind, and the tone mapping.
 */
const COMMON = `
${SKY_GLSL}
uniform sampler2D uAlbedo;
uniform sampler2D uRelief;
uniform vec3 uSunDirection;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uCameraPos;
uniform float uHaze;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vTex;
varying vec4 vTint;

const float TILES = ${ATLAS_TILES.toFixed(1)};
const float CELL = ${ATLAS_CELL.toFixed(1)};
const float PAD = ${ATLAS_PAD.toFixed(1)};
const float CONTENT = ${ATLAS_CONTENT.toFixed(1)};
const float SIZE = ${ATLAS_SIZE.toFixed(1)};

vec3 toLinear(vec3 c){ return c * c; }

/** Where a point of a tile of the atlas is, its coordinates wrapped inside the tile. */
vec2 atlasUV(float tile, vec2 uv){
    vec2 cell = vec2(mod(tile, TILES), floor(tile / TILES));
    return (cell * CELL + PAD + fract(uv) * CONTENT) / SIZE;
}

/**
 * Read a tile of the atlas. With derivatives and explicit levels, the level of detail is measured on the
 * coordinates before they wrap, so the edge of a tile shows no seam.
 */
vec4 atlas(sampler2D map, float tile, vec2 uv){
#if defined(GL_OES_standard_derivatives) && defined(GL_EXT_shader_texture_lod)
    vec2 texels = uv * CONTENT;
    vec2 dx = dFdx(texels);
    vec2 dy = dFdy(texels);
    float level = clamp(0.5 * log2(max(dot(dx, dx), dot(dy, dy))), 0.0, 4.0);
    return texture2DLodEXT(map, atlasUV(tile, uv), level);
#else
    return texture2D(map, atlasUV(tile, uv), -0.5);
#endif
}

/** Bend a normal by the slope of a height over the screen: bumps without tangents. */
vec3 bump(vec3 n, float height){
#ifdef GL_OES_standard_derivatives
    vec3 dpx = dFdx(vWorld);
    vec3 dpy = dFdy(vWorld);
    float dhx = dFdx(height);
    float dhy = dFdy(height);
    vec3 r1 = cross(dpy, n);
    vec3 r2 = cross(n, dpx);
    float det = dot(dpx, r1);
    vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
    return normalize(abs(det) * n - grad);
#else
    return n;
#endif
}

/** The share of the light of the sun the clouds let down to the pixel: their shadows drift with them. */
float sunThrough(){
    vec2 toward = uSunDirection.xy / max(uSunDirection.z, 0.25) * (CLOUD_HEIGHT - vWorld.z);
    return 1.0 - 0.6 * cloudDensity(vWorld.xy + toward);
}

/** The light on a surface of linear color: the sun, the sky above and the ground below, a little shine. */
vec3 light(vec3 albedo, vec3 n, float shine, float translucent){
    vec3 view = normalize(uCameraPos - vWorld);
    vec3 sun = toLinear(uSunColor) * 2.1 * sunThrough();
    float facing = dot(n, uSunDirection);
    float diffuse = max(facing, 0.0) + translucent * max(-facing, 0.0) * 0.6;
    vec3 ambient = mix(toLinear(uGroundColor), toLinear(uSkyColor), n.z * 0.5 + 0.5) * 0.85;
    vec3 halfway = normalize(uSunDirection + view);
    float specular = pow(max(dot(n, halfway), 0.0), mix(8.0, 80.0, shine)) * shine * step(0.0, facing);
    return albedo * (ambient + sun * diffuse) + sun * specular * 0.5;
}

/**
 * The dithered fade of a model between two levels of detail, by the alpha of its tint (\`fadeTint\`): a share
 * \`f\` keeps the pixels of a fixed pattern under \`f\`, a share \`-f\` the others.
 */
void fade(){
    float f = uTint.a;
    if(f >= 1.0) return;
    float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if(f > 0.0 ? d >= f : d < -f) discard;
}

/** Tone map the linear light and bring it back to sRGB. */
vec3 toneMapped(vec3 x){
    return sqrt(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0));
}

/**
 * Fade a color shown, and veil it with the haze of the distance, of the color of the horizon behind. It is
 * divided by the alpha of the tint, which the engine premultiplies and multiplies it by: a faded pixel keeps
 * its color and stays opaque.
 */
vec4 present(vec3 color){
    fade();
    float haze = 1.0 - exp(-distance(vWorld, uCameraPos) * uHaze);
    vec3 horizon = skyAt(vec3(vWorld.xy - uCameraPos.xy, 0.0));
    return vec4(mix(color, horizon, haze), 1.0) / uTint.a;
}

/** The pixel of a surface of linear light. */
vec4 finish(vec3 linear){
    return present(toneMapped(linear));
}
`

/**
 * The ground. The vertex color is a tint; the layers over grass are weighed by `u` (rock), `v` (sand), and
 * the fourth component of `aData`: earth when positive, snow when negative. Below -1.5, it is water.
 */
const TERRAIN = `${COMMON}
const float GRASS = ${surfaceOf("grass").toFixed(1)};
const float DIRT = ${surfaceOf("dirt").toFixed(1)};
const float ROCK = ${surfaceOf("rock").toFixed(1)};
const float SAND = ${surfaceOf("sand").toFixed(1)};
const float SNOW = ${surfaceOf("snow").toFixed(1)};

vec4 layer(sampler2D map, float tile, float metres){
    // Two scales, mixed by a slow wobble, so the repetition does not show from afar.
    vec2 uv = vWorld.xy / metres;
    float wobble = 0.5 + 0.5 * sin(vWorld.x * 0.013 + sin(vWorld.y * 0.017) * 2.0);
    return mix(atlas(map, tile, uv), atlas(map, tile, uv * 0.27 + 0.31), wobble * 0.5);
}

/** The rock, projected on the three planes, weighed by the normal: no stretching on the cliffs. */
vec4 rock(sampler2D map, vec3 n){
    vec3 w = abs(n);
    w = w * w * w;
    w /= w.x + w.y + w.z;
    vec3 p = vWorld / 9.0;
    return atlas(map, ROCK, p.yz) * w.x + atlas(map, ROCK, p.xz) * w.y + atlas(map, ROCK, p.xy) * w.z;
}

vec4 shade(vec2 uv, vec4 data){
    vec3 n = normalize(vNormal);
    if(data.w < -1.5){
        // WATER: the sky it mirrors, more of it at a grazing angle, over the color of the depth.
        vec3 view = normalize(uCameraPos - vWorld);
        float ripple = sin(vWorld.x * 0.9 + uSunDirection.x) * sin(vWorld.y * 1.1) * 0.03;
        vec3 wn = normalize(vec3(ripple, ripple * 0.7, 1.0));
        float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(view, wn), 0.0), 5.0);
        vec3 mirrored = reflect(-view, wn);
        mirrored.z = max(mirrored.z, 0.0);
        vec3 sky = withClouds(skyAt(mirrored), mirrored, vWorld.xy);
        vec3 deep = toLinear(vTint.rgb) * (toLinear(uSkyColor) + toLinear(uSunColor) * 0.6 * sunThrough());
        vec3 halfway = normalize(uSunDirection + view);
        vec3 glint = toLinear(uSunColor) * pow(max(dot(wn, halfway), 0.0), 200.0) * 4.0 * sunThrough();
        return present(min(mix(toneMapped(deep), sky, fresnel) + toneMapped(glint), vec3(1.0)));
    }
    float rockW = uv.x;
    float sandW = uv.y;
    float snowW = max(-data.w, 0.0);
    float dirtW = max(data.w, 0.0);
    float grassW = max(0.0, 1.0 - rockW - sandW - snowW - dirtW);
    vec4 albedo = layer(uAlbedo, GRASS, 4.0) * grassW;
    float height = layer(uRelief, GRASS, 4.0).r * grassW;
    if(dirtW > 0.01){
        albedo += layer(uAlbedo, DIRT, 4.0) * dirtW;
        height += layer(uRelief, DIRT, 4.0).r * dirtW;
    }
    if(sandW > 0.01){
        albedo += layer(uAlbedo, SAND, 4.0) * sandW;
        height += layer(uRelief, SAND, 4.0).r * sandW;
    }
    if(snowW > 0.01){
        albedo += layer(uAlbedo, SNOW, 6.0) * snowW;
        height += layer(uRelief, SNOW, 6.0).r * snowW;
    }
    if(rockW > 0.01){
        albedo += rock(uAlbedo, n) * rockW;
        height += rock(uRelief, n).r * rockW;
    }
    vec3 bumped = bump(n, height * 0.08);
    vec3 color = toLinear(albedo.rgb * vTint.rgb);
    return finish(light(color, bumped, 0.08 + snowW * 0.3, 0.0));
}
`

/**
 * Buildings, rocks, trees and the rest. The fourth component of `aData` is the tile of the atlas plus one,
 * 0 for a surface of plain vertex color, negative for foliage that sways; `u, v` are in metres along the
 * surface.
 */
const SURFACE = `${COMMON}
uniform vec4 uMetres0;
uniform vec4 uMetres1;
uniform vec4 uMetres2;
uniform vec4 uMetres3;
const float FOLIAGE = ${surfaceOf("leaves").toFixed(1)};

float metresOf(float tile){
    vec4 row = tile < 4.0 ? uMetres0 : tile < 8.0 ? uMetres1 : tile < 12.0 ? uMetres2 : uMetres3;
    float i = mod(tile, 4.0);
    return i < 1.0 ? row.x : i < 2.0 ? row.y : i < 3.0 ? row.z : row.w;
}

vec4 shade(vec2 uv, vec4 data){
    vec3 n = normalize(vNormal);
    float tile = abs(data.w) - 1.0;
    if(tile < -0.5) return finish(light(toLinear(vTint.rgb), n, 0.1, 0.0));
    vec2 tex = vTex / metresOf(tile);
    vec4 albedo = atlas(uAlbedo, tile, tex);
    bool foliage = tile >= FOLIAGE - 0.5;
    if(foliage && albedo.a < 0.5) discard;
    if(foliage) albedo.rgb /= max(albedo.a, 0.001);
    float height = atlas(uRelief, tile, tex).r;
    vec3 bumped = foliage ? n : bump(n, height * 0.05);
    vec3 color = toLinear(albedo.rgb * vTint.rgb);
    return finish(light(color, bumped, foliage ? 0.2 : 0.12, foliage ? 1.0 : 0.0));
}
`

/**
 * The vertex stage of the billboards: `aPosition` is the foot of the card, `aUV` its corner (the side, 0
 * left and 1 right, the rise from 0 to 1), and `aData` its half width, its height, the heading of its
 * object and its code (`billboardCode`). It spreads the corner toward the eye, and picks the view of the
 * impostor the eye is nearest to.
 */
const BILLBOARD_VERTEX = billboardVertex(
    IMPOSTOR_FRAME, IMPOSTOR_FRAMES, IMPOSTOR_INSET, IMPOSTOR_SIZE, IMPOSTOR_SIZE,
)

/**
 * The vertex stage of the billboards of an atlas of impostors: frames of a side, so many to a row, a margin
 * within them, and the size of the atlas, in texels.
 */
function billboardVertex(
    frame: number, frames: number, inset: number, width: number, height: number,
): string {
    return `
uniform float uTime;
uniform float uWind;
uniform vec3 uCameraPos;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vTex;
varying vec4 vTint;
varying vec2 vHeading;
${BILLBOARD_GLSL}

const float VIEWS = ${IMPOSTOR_VIEWS.toFixed(1)};
const float FRAMES = ${frames.toFixed(1)};
const float FRAME = ${frame.toFixed(1)};
const float INSET = ${inset.toFixed(1)};
const vec2 ATLAS = vec2(${width.toFixed(1)}, ${height.toFixed(1)});
const float TAU = 6.2831853;

void main(){
    float code = aData.w;
    float impostor = floor(code / 128.0);
    float sway = mod(floor(code / 64.0), 2.0);
    float mode = mod(floor(code / 16.0), 4.0);
    float tilt = mod(code, 16.0) / 15.0;
    float heading = aData.z;
    vec4 foot = uModel * vec4(aPosition, 1.0);
    vec3 toEye = uCameraPos - foot.xyz;
    vec3 right;
    vec3 up;
    billboardAxes(mode, toEye, heading, tilt, right, up);
    float side = aUV.x * 2.0 - 1.0;
    vec3 world = foot.xyz + right * side * aData.x + up * aUV.y * aData.y;
    float wind = sway * uWind * aUV.y;
    world.x += wind * sin(uTime * 1.7 + foot.x * 0.35 + foot.y * 0.2) * 0.12;
    world.y += wind * cos(uTime * 1.3 + foot.y * 0.31) * 0.08;
    gl_Position = uViewProjection * vec4(world, 1.0);

    float turn = atan(toEye.y, toEye.x) - heading;
    float view = mod(floor(turn / TAU * VIEWS + 0.5), VIEWS);
    float frame = impostor * VIEWS + view;
    vec2 cell = vec2(mod(frame, FRAMES), floor(frame / FRAMES));
    vec2 inFrame = vec2(aUV.x, 1.0 - aUV.y);
    vTex = (cell * FRAME + INSET + inFrame * (FRAME - 2.0 * INSET)) / ATLAS;
    vWorld = world;
    vNormal = vec3(0.0, 0.0, 1.0);
    vHeading = vec2(cos(heading), sin(heading));
    vTint = aColor;
    vUV = vec2(0.0);
    vColor = vec4(1.0);
    vData = aData;
    gl_PointSize = uPointSize;
}
`
}

/** The billboards: the color and the normal of the view of the impostor, lit as the shape it stands for. */
const BILLBOARD = `${COMMON}
uniform sampler2D uImpostorAlbedo;
uniform sampler2D uImpostorNormal;
varying vec2 vHeading;

vec4 shade(vec2 uv, vec4 data){
    vec4 albedo = texture2D(uImpostorAlbedo, vTex);
    if(albedo.a < 0.5) discard;
    albedo.rgb /= albedo.a;
    vec3 own = texture2D(uImpostorNormal, vTex).rgb * 2.0 - 1.0;
    vec3 n = normalize(vec3(
        own.x * vHeading.x - own.y * vHeading.y, own.x * vHeading.y + own.y * vHeading.x, own.z));
    vec3 color = toLinear(albedo.rgb * vTint.rgb);
    return finish(light(color, n, 0.15, 0.6));
}
`

/**
 * The ground covers, such as the roof of a forest: the texture of the crowns laid by the place in the world,
 * bumped by its relief, lit a little through as foliage. The fourth component of `aData` is its density: a
 * sparse cover keeps only the tops of its crowns, the ground showing between them. Where a crown is only a
 * few pixels, such tops would flicker or vanish: the cover keeps there a share of its pixels as dense as it
 * is, by a fixed pattern apart from the one of the fades, so the ground seen through gives the right mean.
 */
const COVER = `${COMMON}
uniform sampler2D uCanopyAlbedo;
uniform sampler2D uCanopyRelief;
const float CANOPY_METRES = ${CANOPY_METRES.toFixed(1)};

vec4 shade(vec2 uv, vec4 data){
    vec3 n = normalize(vNormal);
    vec2 tex = vWorld.xy / CANOPY_METRES;
    vec3 albedo = texture2D(uCanopyAlbedo, tex).rgb;
    float height = texture2D(uCanopyRelief, tex).r;
    float far = 0.0;
#ifdef GL_OES_standard_derivatives
    far = smoothstep(0.03, 0.1, length(fwidth(tex)));
#endif
    if(height < (1.0 - data.w) * (1.0 - far)) discard;
    vec2 cell = gl_FragCoord.xy + vec2(29.0, 71.0);
    float dither = fract(52.9829189 * fract(dot(cell, vec2(0.00583715, 0.06711056))));
    if(dither >= mix(1.0, data.w, far)) discard;
    vec3 bumped = bump(n, height * 2.5);
    return finish(light(toLinear(albedo * vTint.rgb), bumped, 0.1, 0.5));
}
`

/** The extensions the materials read when the context has them. */
const EXTENSIONS = ["OES_standard_derivatives", "EXT_shader_texture_lod"]

/** The textures and materials of the world, made once. */
export interface WorldMaterials {
    readonly terrain: Material
    readonly surface: Material
    readonly billboards: Material
    readonly cover: Material
    readonly albedo: Texture
    readonly canopyAlbedo: Texture
    readonly canopyRelief: Texture
    readonly relief: Texture
    readonly impostorAlbedo: Texture
    readonly impostorNormal: Texture

    /** Where each shape stands in its impostor, by index of impostor. */
    readonly impostors: readonly ImpostorBounds[]

    /** The billboards of the towns seen from afar, and their atlas, baked as the towns come near. */
    readonly townBillboards: Material
    readonly townAlbedo: Texture
    readonly townNormal: Texture

    /** The colors of the atlas of materials, which the impostors of the towns are baked from. */
    readonly atlasAlbedo: PixelData

    /** The sky: seen behind the scene, mirrored by the water, and shading the ground with its clouds. */
    readonly sky: SkyLight
}

/**
 * Paint the atlas of the materials, bake the impostors from it, and make the materials of the ground, of
 * everything standing on it, and of the billboards.
 */
export function createWorldMaterials(gpu: Gpu, seed: number): WorldMaterials {
    const images = paintAtlas(seed)
    const sampling = { ...SURFACE_SAMPLING, wrap: "clamp" as const }
    const albedo = Texture.fromPixels(gpu, images.albedo, sampling)
    const relief = Texture.fromPixels(gpu, images.relief, sampling)
    const baked = bakeImpostors(images.albedo)
    const coverage = cutoutMipmaps(baked.albedo, 0.5, IMPOSTOR_FRAMES)
    const impostorAlbedo = Texture.fromMipmaps(gpu, coverage, sampling)
    const impostorNormal = Texture.fromMipmaps(gpu, normalMipmaps(baked.normal), sampling)
    const terrain = new Material(new Shader(gpu, {
        vertex: VERTEX, fragment: TERRAIN, layout: "floats", extensions: EXTENSIONS,
    }))
    const surface = new Material(new Shader(gpu, {
        vertex: VERTEX, fragment: SURFACE, layout: "floats", extensions: EXTENSIONS,
    }))
    const billboards = new Material(new Shader(gpu, {
        vertex: BILLBOARD_VERTEX, fragment: BILLBOARD, layout: "floats", extensions: EXTENSIONS,
    }))
    const canopy = paintCanopy(seed, crownColor(baked.albedo))
    const canopyAlbedo = Texture.fromPixels(gpu, canopy.albedo, SURFACE_SAMPLING)
    const canopyRelief = Texture.fromPixels(gpu, canopy.relief, SURFACE_SAMPLING)
    const cover = new Material(new Shader(gpu, {
        vertex: VERTEX, fragment: COVER, layout: "floats", extensions: EXTENSIONS,
    }))
    trySet(cover, "uCanopyAlbedo", canopyAlbedo)
    trySet(cover, "uCanopyRelief", canopyRelief)
    trySet(billboards, "uImpostorAlbedo", impostorAlbedo)
    trySet(billboards, "uImpostorNormal", impostorNormal)
    const metres = MATERIALS.map(material => material.metres)
    while(metres.length < 16) metres.push(1)
    for(const material of [terrain, surface]){
        trySet(material, "uAlbedo", albedo)
        trySet(material, "uRelief", relief)
    }
    for(let row = 0; row < 4; row++) trySet(surface, `uMetres${row}`, metres.slice(row * 4, row * 4 + 4))
    const townSampling = { filter: "linear", wrap: "clamp", mipmaps: false } as const
    const townAlbedo = new Texture(gpu, TOWN_ATLAS_WIDTH, TOWN_ATLAS_HEIGHT, townSampling)
    const townNormal = new Texture(gpu, TOWN_ATLAS_WIDTH, TOWN_ATLAS_HEIGHT, townSampling)
    const townBillboards = new Material(new Shader(gpu, {
        vertex: billboardVertex(TOWN_FRAME, TOWN_ROW, TOWN_INSET, TOWN_ATLAS_WIDTH, TOWN_ATLAS_HEIGHT),
        fragment: BILLBOARD, layout: "floats", extensions: EXTENSIONS,
    }))
    trySet(townBillboards, "uImpostorAlbedo", townAlbedo)
    trySet(townBillboards, "uImpostorNormal", townNormal)
    const sky = new SkyLight(gpu, seed)
    for(const material of [terrain, surface, billboards, cover, townBillboards]) sky.apply(material)
    return {
        terrain, surface, billboards, cover, albedo, relief, canopyAlbedo, canopyRelief, impostorAlbedo,
        impostorNormal, impostors: baked.bounds, townBillboards, townAlbedo, townNormal,
        atlasAlbedo: images.albedo, sky,
    }
}

/** The values of the light of a frame. */
export interface FrameLight {
    readonly lighting: Lighting
    readonly eye: Vec3

    /** How thick the haze is, per metre. */
    readonly hazeDensity: number

    /** The time, in seconds, for the wind. */
    readonly time: number
}

/** Give the materials of the world the light of the frame. */
export function setWorldLight(materials: WorldMaterials, frame: FrameLight): void {
    const { lighting, eye } = frame
    const { terrain, surface, billboards, cover, townBillboards } = materials
    const lit = [terrain, surface, billboards, cover, townBillboards]
    for(const material of lit){
        trySet(material, "uSunDirection", lighting.sunDirection)
        trySet(material, "uSunColor", rgb(lighting.sunColor))
        trySet(material, "uSkyColor", rgb(lighting.skyColor))
        trySet(material, "uGroundColor", rgb(lighting.groundColor))
        materials.sky.apply(material)
        trySet(material, "uHaze", frame.hazeDensity)
        trySet(material, "uCameraPos", eye)
        trySet(material, "uTime", frame.time)
        trySet(material, "uWind", material === materials.terrain ? 0 : 1)
    }
}

/** Set a uniform the compiler may have removed as unused: a material without it ignores it. */
function trySet(material: Material, name: string, value: Parameters<Material["set"]>[1]): void {
    if(material.shader.uniforms.has(name)) material.set(name, value)
}

const TRIPLE = [0, 0, 0]

function rgb(color: { r: number, g: number, b: number }): number[] {
    TRIPLE[0] = color.r
    TRIPLE[1] = color.g
    TRIPLE[2] = color.b
    return TRIPLE
}
