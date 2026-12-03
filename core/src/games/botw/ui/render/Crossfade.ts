import { Color } from "../../../../engine/math"
import type { Model, Painter } from "../../../../engine/gpu"

/** How long a level of detail takes to give way to the next, in seconds. */
export const FADE_SECONDS = 0.3

/** The least share of a fade sent to the shaders, so a share is never 0 nor -0. */
const LEAST = 0.002

/**
 * The share of a dithered fade, as the alpha of the tint of a model: the share of the pixels kept, positive
 * for what comes in, negative for what goes out, so the two together fill each pixel once. The engine
 * premultiplies the tint, so the shaders divide their whole color by its alpha.
 */
export function fadeTint(share: number, coming: boolean, out: Color): Color {
    const kept = Math.min(1, Math.max(LEAST, share))
    return out.set(1, 1, 1, kept >= 1 ? 1 : coming ? kept : -kept)
}

/**
 * The models of one thing drawn, such as the objects of a chunk, which give way to the next ones by a
 * dithered fade instead of at once.
 *
 * @remarks
 * The new models come in over {@link FADE_SECONDS} while the old ones go out on the very pixels the new ones
 * leave, so the thing never shows a hole nor both at once. The fade starts at the first draw of the new
 * models, so one built away from the eye is not half done when it is seen. It owns its models and frees them.
 */
export class Crossfade {

    /** The models drawn now, the ones coming in included. */
    public get models(): readonly Model[] { return this.#current }

    /** Is a fade going on? */
    public get fading(): boolean { return this.#since !== null || this.#leaving.length > 0 }

    /**
     * Put models in place of the ones drawn.
     *
     * @param fade - Fade them in; without, they show at once and the old ones go at once.
     */
    public replace(models: Model[], fade = true): void {
        free(this.#leaving)
        if(fade){
            this.#leaving = this.#current
        }
        else {
            free(this.#current)
            this.#leaving = []
        }
        this.#current = models
        this.#since = fade && models.length + this.#leaving.length > 0 ? Number.NaN : null
    }

    /**
     * Draw the models, faded.
     *
     * @param now - The time, in seconds.
     */
    public draw(painter: Painter, now: number, hidden = false): void {
        if(hidden){
            this.#hide(painter, now)
            return
        }
        this.#hiddenSince = null
        if(this.#since !== null && Number.isNaN(this.#since)) this.#since = now
        const share = this.#since === null ? 1 : (now - this.#since) / FADE_SECONDS
        if(share >= 1){
            free(this.#leaving)
            this.#leaving = []
            this.#since = null
            for(const model of this.#current) painter.model(model)
            return
        }
        painter.push()
        painter.setTint(fadeTint(share, true, TINT))
        for(const model of this.#current) painter.model(model)
        painter.setTint(fadeTint(share, false, TINT))
        for(const model of this.#leaving) painter.model(model)
        painter.pop()
    }

    /**
     * End the fade at once, the old models freed: for models hidden meanwhile, which should show whole once
     * seen again.
     */
    public settle(): void {
        free(this.#leaving)
        this.#leaving = []
        this.#since = null
    }

    /** Free every model. */
    public dispose(): void {
        free(this.#current)
        free(this.#leaving)
        this.#current = []
        this.#leaving = []
        this.#since = null
    }


    /**
     * Fade the models out from the first draw hidden, then draw nothing: for models something else now
     * draws whole, which fade out over it instead of going at once.
     */
    #hide(painter: Painter, now: number): void {
        this.settle()
        if(this.#hiddenSince === null) this.#hiddenSince = now
        const share = (now - this.#hiddenSince) / FADE_SECONDS
        if(share >= 1) return
        painter.push()
        painter.setTint(fadeTint(share, false, TINT))
        for(const model of this.#current) painter.model(model)
        painter.pop()
    }

    #current: Model[] = []

    /** When the models began to fade out hidden, null while shown. */
    #hiddenSince: number | null = null
    #leaving: Model[] = []

    /** When the fade started, NaN until its first draw, null when there is none. */
    #since: number | null = null
}

const TINT = new Color(1, 1, 1, 1)

function free(models: readonly Model[]): void {
    for(const model of models) model.dispose()
}
