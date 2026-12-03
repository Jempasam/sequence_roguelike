import type { Sdl } from "@kmamal/sdl"
import type { Cancel, FocusPort } from "@game/core"

/** Tells the focus of the SDL window. */
export class SdlFocus implements FocusPort {


    constructor(window: Sdl.Video.Window){
        window.on("blur", () => this.#tell(false))
        window.on("focus", () => this.#tell(true))
    }


    public watch(listener: (focused: boolean) => void): Cancel {
        this.#listeners.add(listener)
        return { cancel: () => { this.#listeners.delete(listener) } }
    }


    readonly #listeners = new Set<(focused: boolean) => void>()

    #tell(focused: boolean): void {
        for(const listener of this.#listeners) listener(focused)
    }
}
