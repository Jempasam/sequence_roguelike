import type { Dictionary } from "../data/Dictionary"
import { Sprite, Texture } from "../../../engine/gpu"
import type { Gpu } from "../../../engine/gpu"
import { decodePng } from "../../../engine/image"

/**
 * The pictures of the dictionary as sprites: each read, decoded and sent to the GPU the first time it is
 * asked for, then kept until the shelf is disposed.
 */
export class TextureShelf {


    constructor(
        private readonly gpu: Gpu,
        private readonly dictionary: Dictionary,
    ){}


    /** The sprite of a texture. It never rejects a texture already asked for: it rejects again. */
    public sprite(textureId: number): Promise<Sprite> {
        let sprite = this.#sprites.get(textureId)
        if(!sprite){
            sprite = this.#load(textureId)
            sprite.catch(() => this.#sprites.delete(textureId))
            this.#sprites.set(textureId, sprite)
        }
        return sprite
    }

    /** Free the textures held, those still being read once they are read. */
    public dispose(): void {
        this.#disposed = true
        for(const texture of this.#textures) texture.dispose()
        this.#textures.length = 0
        this.#sprites.clear()
    }


    async #load(textureId: number): Promise<Sprite> {
        const bytes = await this.dictionary.texture(textureId)
        const texture = Texture.fromPixels(this.gpu, decodePng(bytes, `${textureId}.png`))
        if(this.#disposed){
            texture.dispose()
            throw new Error("The shelf was disposed while a texture was read.")
        }
        this.#textures.push(texture)
        return Sprite.whole(texture)
    }


    readonly #sprites = new Map<number, Promise<Sprite>>()
    readonly #textures: Texture[] = []
    #disposed = false
}
