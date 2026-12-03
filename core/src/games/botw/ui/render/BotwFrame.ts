import { RenderTexture, TextureSurface } from "../../../../engine/gpu"
import type { Camera, Gpu, Painter, ScreenSurface, TargetSurface } from "../../../../engine/gpu"
import type { BotwGame } from "../BotwGame"
import { Ssao } from "./Ssao"

/**
 * The passes of a frame of the open world: the sky, the far land with its own depth range, then the near
 * scene over it.
 *
 * @remarks
 * Where the GPU can read a depth, the scene is drawn off screen, then brought to the screen darkened by its
 * ambient occlusion. Elsewhere it is drawn straight on the screen.
 */
export class BotwFrame {

    constructor(gpu: Gpu){
        this.#gpu = gpu
        this.#ssao = gpu.depthTextures ? new Ssao(gpu) : null
    }


    /**
     * Draw the scene on the screen, which keeps its camera of the near pass. What is drawn next goes over it.
     *
     * @param pixels - A camera in the pixel space of the screen.
     */
    public draw(painter: Painter, screen: ScreenSurface, pixels: Camera, game: BotwGame): void {
        const { width, height } = screen
        const scene = this.#ssao ? this.#sceneOf(width, height) : null
        const target: TargetSurface = scene ?? screen
        painter.setTarget(target)
        target.clear(game.clearColor, true)

        // SKY //
        target.camera = pixels
        game.drawSky(painter, width, height)
        this.#gpu.clearDepth(target)

        // LAND //
        target.camera = game.farCamera
        game.drawFar(painter)
        this.#gpu.clearDepth(target)
        target.camera = game.camera
        game.draw(painter)

        // OCCLUSION //
        painter.setTarget(screen)
        if(scene && this.#ssao){
            screen.camera = pixels
            this.#ssao.resolve(painter, scene.texture, screen, game.view)
        }
        screen.camera = game.camera
    }

    /** Free the off screen textures and the shaders. */
    public dispose(): void {
        this.#scene?.texture.dispose()
        this.#scene = null
        this.#ssao?.dispose()
    }


    readonly #gpu: Gpu
    readonly #ssao: Ssao | null
    #scene: TextureSurface | null = null

    /** The off screen surface of the scene, made again when the screen changes size: a texture only grows. */
    #sceneOf(width: number, height: number): TextureSurface {
        const current = this.#scene
        if(current && current.width === width && current.height === height) return current
        current?.texture.dispose()
        const texture = new RenderTexture(this.#gpu, width, height, { depth: "texture" })
        this.#scene = new TextureSurface(this.#gpu, texture)
        return this.#scene
    }
}
