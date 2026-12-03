import { Material, RenderTexture, Shader, TextureSurface } from "../../../../engine/gpu"
import type { Gpu, OrbitCamera, Painter, TargetSurface } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"

/** How far around a point what stands there hides the sky from it, in metres. */
const RADIUS = 1.1

/** How many places around a pixel are looked at. */
const SAMPLES = 12

/** The distances over which the occlusion dies out, in metres: past them it would only be noise. */
const FADE_FROM = 50
const FADE_TO = 90

/** Reading the depth of the scene as a distance along the view, in metres. */
const DEPTH = `
uniform highp sampler2D uDepth;
uniform vec2 uRange;

float distanceAt(vec2 uv){
    float depth = texture2D(uDepth, uv).r;
    return uRange.x * uRange.y / (uRange.y - depth * (uRange.y - uRange.x));
}
`

/**
 * How much of the sky each pixel sees, in red: places around it, on a spiral turned from pixel to pixel,
 * hide it the more they stand above the plane of its surface. The surface is told by the depths beside it.
 */
const OCCLUSION = `
${DEPTH}
uniform vec2 uTan;
uniform vec2 uTexel;

vec3 pointAt(vec2 uv){
    float z = distanceAt(uv);
    return vec3((uv.x * 2.0 - 1.0) * uTan.x * z, (1.0 - uv.y * 2.0) * uTan.y * z, -z);
}

/** The shorter of the two steps to a neighbor: the other may jump over an edge. */
vec3 slope(vec3 ahead, vec3 behind){
    return abs(ahead.z) < abs(behind.z) ? ahead : behind;
}

vec4 shade(vec2 uv, vec4 data){
    vec3 p = pointAt(uv);
    if(-p.z > ${FADE_TO.toFixed(1)}) return vec4(1.0);
    vec2 across = vec2(uTexel.x, 0.0);
    vec2 down = vec2(0.0, uTexel.y);
    vec3 right = slope(pointAt(uv + across) - p, p - pointAt(uv - across));
    vec3 up = slope(pointAt(uv - down) - p, p - pointAt(uv + down));
    vec3 n = normalize(cross(right, up));
    float reach = min(${RADIUS.toFixed(2)} / (-p.z * uTan.y * 2.0), 0.12);
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    float hidden = 0.0;
    for(int i = 0; i < ${SAMPLES}; i++){
        float share = (float(i) + 0.5) / ${SAMPLES.toFixed(1)};
        float angle = turn + float(i) * 2.3999632;
        vec2 offset = vec2(cos(angle) * uTan.y / uTan.x, sin(angle)) * share * reach;
        vec3 toward = pointAt(uv + offset) - p;
        float far = dot(toward, toward);
        float above = max(dot(toward, n) - 0.025 + p.z * 0.0015, 0.0);
        hidden += above / (far + 0.08) * max(0.0, 1.0 - far / ${(RADIUS * RADIUS).toFixed(3)});
    }
    float seen = clamp(1.0 - hidden * 1.5 / ${SAMPLES.toFixed(1)}, 0.0, 1.0);
    seen = mix(seen, 1.0, smoothstep(${FADE_FROM.toFixed(1)}, ${FADE_TO.toFixed(1)}, -p.z));
    return vec4(vec3(seen), 1.0);
}
`

/** The scene darkened by its occlusion, blurred over the pixels around that lie about as far. */
const COMPOSITE = `
${DEPTH}
uniform sampler2D uOcclusion;
uniform vec2 uOcclusionTexel;

vec4 shade(vec2 uv, vec4 data){
    vec3 color = texture2D(uTexture, uv).rgb;
    float z = distanceAt(uv);
    if(z > ${FADE_TO.toFixed(1)}) return vec4(color, 1.0);
    float sum = 0.0;
    float total = 0.0;
    for(int j = 0; j < 4; j++){
        for(int i = 0; i < 4; i++){
            vec2 at = uv + (vec2(float(i), float(j)) - 1.5) * uOcclusionTexel;
            float weight = max(0.0, 1.0 - abs(distanceAt(at) - z) / (0.04 * z + 0.15)) + 0.001;
            sum += texture2D(uOcclusion, at).r * weight;
            total += weight;
        }
    }
    return vec4(color * (sum / total), 1.0);
}
`

const LIT = new Color(1, 1, 1, 1)

/**
 * Screen space ambient occlusion: darkens the creases, the feet of the walls and of the trees, from the depth
 * of the scene alone. The occlusion is computed at half the resolution, then blurred along the surfaces.
 */
export class Ssao {

    constructor(gpu: Gpu){
        this.#gpu = gpu
        this.#occlusionShader = Shader.fragment(gpu, OCCLUSION)
        this.#compositeShader = Shader.fragment(gpu, COMPOSITE)
        this.#occlusion = new Material(this.#occlusionShader)
        this.#composite = new Material(this.#compositeShader)
    }


    /**
     * Copy a scene to a target, darkened by its occlusion.
     *
     * @param scene - The scene drawn, with a readable depth, which holds the one of the near pass.
     * @param target - Where it goes, its camera in the pixel space of its size, of the size of the scene.
     * @param view - The view the near pass was drawn with.
     */
    public resolve(painter: Painter, scene: RenderTexture, target: TargetSurface, view: OrbitCamera): void {
        const depth = scene.depthTexture
        if(!depth) throw new Error("The ambient occlusion reads the depth of the scene, which keeps none to read.")
        const half = this.#half(Math.ceil(scene.width / 2), Math.ceil(scene.height / 2))
        const range = [view.near, view.far]
        const tan = Math.tan(view.fov / 2)

        // OCCLUSION //
        const occlusion = this.#occlusion
        occlusion.set("uDepth", depth)
        occlusion.set("uRange", range)
        occlusion.set("uTan", [tan * scene.width / scene.height, tan])
        occlusion.set("uTexel", [1 / scene.width, 1 / scene.height])
        half.clear(LIT)
        this.#pass(painter, half, occlusion, () => painter.blit(this.#gpu.white))

        // COMPOSITE //
        const composite = this.#composite
        composite.set("uDepth", depth)
        composite.set("uRange", range)
        composite.set("uOcclusion", half.texture)
        composite.set("uOcclusionTexel", [1 / half.width, 1 / half.height])
        this.#pass(painter, target, composite, () => painter.blit(scene.sprite))
    }

    /** Free the textures and the shaders. */
    public dispose(): void {
        this.#surface?.texture.dispose()
        this.#surface = null
        this.#occlusionShader.dispose()
        this.#compositeShader.dispose()
    }


    readonly #gpu: Gpu
    readonly #occlusionShader: Shader
    readonly #compositeShader: Shader
    readonly #occlusion: Material
    readonly #composite: Material
    #surface: TextureSurface | null = null

    /** The surface the occlusion is computed on, made again when its size changes: a texture only grows. */
    #half(width: number, height: number): TextureSurface {
        const current = this.#surface
        if(current && current.width === width && current.height === height) return current
        current?.texture.dispose()
        this.#surface = new TextureSurface(this.#gpu, new RenderTexture(this.#gpu, width, height))
        return this.#surface
    }

    /** One pass over a whole target, which the painter goes back from afterwards. */
    #pass(painter: Painter, target: TargetSurface, material: Material, draw: () => void): void {
        const before = painter.surface
        painter.push()
        painter.setTarget(target)
        painter.setMaterial(material)
        painter.setBlend("copy")
        painter.setDepthTest("always")
        draw()
        painter.pop()
        painter.setTarget(before)
    }
}
