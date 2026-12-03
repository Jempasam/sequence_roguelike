/**
 * How a billboard turns toward the eye. The axis is the vertical one of the world, `z`.
 * - {@link BILLBOARD_SPHERICAL}: it faces the eye on every axis.
 * - {@link BILLBOARD_ALL_BUT_AXIS}: it never turns around the vertical; its width keeps the heading it was
 *   given, and it only leans around it toward the eye, by a share, its tilt: a wall seen from afar.
 * - {@link BILLBOARD_AXIS}: it turns around the vertical only, and follows the eye on the other axes by a
 *   share, its tilt: 0 keeps it upright, 1 faces the eye. It leans around its base, which stays put.
 */
export type BillboardMode = typeof BILLBOARD_SPHERICAL | typeof BILLBOARD_ALL_BUT_AXIS | typeof BILLBOARD_AXIS

export const BILLBOARD_SPHERICAL = 0
export const BILLBOARD_ALL_BUT_AXIS = 1
export const BILLBOARD_AXIS = 2

/** The two directions a billboard spreads along: its width, to the right of the eye, and its height. */
export interface BillboardAxes {
    readonly right: [number, number, number]
    readonly up: [number, number, number]
}

/**
 * The directions of a billboard seen from a point: the shader of {@link BILLBOARD_GLSL} does the same, so
 * this is what tests read. A corner is `base + right × side × halfWidth + up × rise × height`.
 *
 * @param toEye - From the base of the billboard to the eye.
 * @param heading - The heading of its width for {@link BILLBOARD_ALL_BUT_AXIS}, in radians from `+x`.
 * @param tilt - For all but {@link BILLBOARD_SPHERICAL}, how much it follows the eye off the vertical,
 *   from 0 to 1.
 */
export function billboardAxes(
    mode: BillboardMode, toEye: readonly [number, number, number], heading: number, tilt: number,
): BillboardAxes {
    const f = normalize(toEye[0], toEye[1], toEye[2], [0, 0, 1])
    let right: [number, number, number]
    if(mode === BILLBOARD_ALL_BUT_AXIS) right = [Math.cos(heading), Math.sin(heading), 0]
    else right = normalize(-f[1], f[0], 0, [1, 0, 0])
    const facing = normalize(...cross(f, right), [0, 0, 1])
    // The height facing the eye goes up, whichever side the eye is on.
    if(facing[2] < 0) for(let i = 0; i < 3; i++) facing[i] = -facing[i]
    if(mode === BILLBOARD_SPHERICAL) return { right, up: facing }
    const up = normalize(facing[0] * tilt, facing[1] * tilt, 1 - tilt + facing[2] * tilt, [0, 0, 1])
    return { right, up }
}

/**
 * The same as {@link billboardAxes}, in GLSL: `void billboardAxes(float mode, vec3 toEye, float heading,
 * float tilt, out vec3 right, out vec3 up)`, for a vertex stage.
 */
export const BILLBOARD_GLSL = `
vec3 billboardNormalize(vec3 v, vec3 fallback){
    float l = length(v);
    return l > 1e-5 ? v / l : fallback;
}

void billboardAxes(float mode, vec3 toEye, float heading, float tilt, out vec3 right, out vec3 up){
    vec3 f = billboardNormalize(toEye, vec3(0.0, 0.0, 1.0));
    if(mode > ${BILLBOARD_ALL_BUT_AXIS - 0.5} && mode < ${BILLBOARD_ALL_BUT_AXIS + 0.5}){
        right = vec3(cos(heading), sin(heading), 0.0);
    } else {
        right = billboardNormalize(vec3(-f.y, f.x, 0.0), vec3(1.0, 0.0, 0.0));
    }
    vec3 facing = billboardNormalize(cross(f, right), vec3(0.0, 0.0, 1.0));
    if(facing.z < 0.0) facing = -facing;
    if(mode < ${BILLBOARD_ALL_BUT_AXIS - 0.5}){
        up = facing;
    } else {
        up = billboardNormalize(vec3(facing.xy * tilt, 1.0 - tilt + facing.z * tilt), vec3(0.0, 0.0, 1.0));
    }
}
`

function cross(a: readonly number[], b: readonly number[]): [number, number, number] {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function normalize(x: number, y: number, z: number, fallback: readonly number[]): [number, number, number] {
    const length = Math.hypot(x, y, z)
    if(length <= 1e-5) return [fallback[0], fallback[1], fallback[2]]
    return [x / length, y / length, z / length]
}
