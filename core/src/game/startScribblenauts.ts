import { Gpu, ScreenSurface } from "../engine/gpu"
import { InputSystem } from "../engine/input"
import { UiRoot } from "../engine/ui"
import { BACKDROP, scribbleTheme } from "../games/scribblenauts/ui/scribbleTheme"
import { ScribbleGame } from "../games/scribblenauts/ui/ScribbleGame"
import type { Removable } from "../lifetime"
import type { Platform } from "../platform"

/** The folder of the light dictionary among the assets of the platform. */
export const SCRIBBLE_FOLDER = "scribblenauts"

/**
 * Runs the explorer of the dictionary of Super Scribblenauts on `platform` until the returned handle is
 * disposed. The light dictionary (`npm run scribble:extract`) is read through the assets of the platform,
 * under `scribblenauts/`, as the words are asked for.
 */
export function startScribblenauts(platform: Platform): Removable {
    const { gfx, loop } = platform
    const input = new InputSystem(platform.input)
    const gpu = new Gpu(gfx)
    const screen = new ScreenSurface(gpu)
    const ui = new UiRoot(gpu, screen, { clipboard: platform.clipboard })
    const theme = scribbleTheme(gpu)
    const game = new ScribbleGame(theme, ui, path => platform.assets.read(`${SCRIBBLE_FOLDER}/${path}`))

    loop.start(dtMs => {
        const dt = Math.min(0.1, dtMs / 1000)
        game.frame(input.beginFrame(dt), dt)
        screen.clear(BACKDROP, true)
        ui.render()
        gpu.flush()
        gfx.present()
    })

    return {
        remove: () => {
            loop.stop()
            game.dispose()
            ui.dispose()
            gpu.dispose()
        },
    }
}
