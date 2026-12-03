import { SKY_AZIMUTHS, SKY_ELEVATIONS } from "../../sim/sky/SkyMap"

/** How high the layer of the clouds is, in metres. */
export const CLOUD_HEIGHT = 1200

/** How many metres the noise of the clouds covers before it repeats. */
export const CLOUD_TILE = 9000

/**
 * What every fragment stage showing the sky shares: the colors of the sky by direction, and the clouds. The
 * colors are the ones shown, tone mapped and in sRGB.
 */
export const SKY_GLSL = `
uniform sampler2D uSkyMap;
uniform sampler2D uCloudNoise;
uniform vec2 uSunHeading;
uniform vec2 uCloudOffset;
uniform vec2 uCloudSun;
uniform vec3 uCloudLight;
uniform vec3 uCloudShade;

const float CLOUD_HEIGHT = ${CLOUD_HEIGHT.toFixed(1)};
const float CLOUD_TILE = ${CLOUD_TILE.toFixed(1)};
const float AZIMUTHS = ${SKY_AZIMUTHS.toFixed(1)};
const float ELEVATIONS = ${SKY_ELEVATIONS.toFixed(1)};

/** The clear sky seen in a unit direction; below the horizon, the horizon. */
vec3 skyAt(vec3 dir){
    float elevation = asin(clamp(dir.z, 0.0, 1.0));
    float azimuth = acos(clamp(dot(normalize(dir.xy + vec2(0.00001, 0.0)), uSunHeading), -1.0, 1.0));
    float u = (0.5 + azimuth / 3.14159265 * (AZIMUTHS - 1.0)) / AZIMUTHS;
    float v = (0.5 + sqrt(elevation / 1.57079633) * (ELEVATIONS - 1.0)) / ELEVATIONS;
    return texture2D(uSkyMap, vec2(u, v)).rgb;
}

/** How thick the clouds are above a place of the ground, from 0 to 1. */
float cloudDensity(vec2 place){
    vec2 uv = (place + uCloudOffset) / CLOUD_TILE;
    float noise = texture2D(uCloudNoise, uv).r * 0.75 + texture2D(uCloudNoise, uv * 3.0 + vec2(0.37, 0.11)).g * 0.25;
    return smoothstep(0.5, 0.76, noise);
}

/**
 * The clouds seen from a place of the ground in a unit direction, over the color behind them. They are shaded
 * by what lies between them and the sun, and melt into the sky near the horizon.
 */
vec3 withClouds(vec3 behind, vec3 dir, vec2 eye){
    vec2 place = eye + dir.xy / max(dir.z, 0.04) * CLOUD_HEIGHT;
    float density = cloudDensity(place);
    float shaded = cloudDensity(place + uCloudSun);
    vec3 cloud = mix(uCloudLight, uCloudShade, clamp(shaded * 0.7 + density * 0.25, 0.0, 1.0));
    return mix(behind, cloud, density * smoothstep(0.015, 0.22, dir.z) * 0.93);
}
`
