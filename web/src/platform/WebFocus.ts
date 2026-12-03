import type { Cancel, FocusPort } from "@game/core"

/** Tells the focus of the page: lost with that of the window, or when the page is hidden. */
export class WebFocus implements FocusPort {


    public watch(listener: (focused: boolean) => void): Cancel {
        const listening = new AbortController()
        const options = { signal: listening.signal }
        window.addEventListener("blur", () => listener(false), options)
        window.addEventListener("focus", () => listener(true), options)
        document.addEventListener("visibilitychange", () => {
            // A page shown again without the focus waits for it.
            listener(!document.hidden && document.hasFocus())
        }, options)
        return { cancel: () => listening.abort() }
    }
}
