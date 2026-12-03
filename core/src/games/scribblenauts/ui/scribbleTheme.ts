import type { Gpu } from "../../../engine/gpu"
import { Color } from "../../../engine/math"
import { NineSlice } from "../../../engine/ui"
import type { StateLooks, Theme } from "../../../engine/ui"
import type { TextColor } from "../../../semantic"
import { pixelFont } from "../../mecard/ui/look/pixelFont"

/** The color of a link to another word, as a part of a text names it. */
export const LINK_COLOR: TextColor = [0.55, 0.8, 1]

/** The color of the text that matters less, such as the label of a row, as a part of a text names it. */
export const DIM_COLOR: TextColor = [0.62, 0.68, 0.78]

/** The same color of the text that matters less, for a label. */
export const DIM_TEXT = new Color(...DIM_COLOR)

/** The color of what is chosen: the title of a word. */
export const CHOSEN_TEXT = new Color(1, 0.88, 0.4)

/** The color of the screen behind the interface. */
export const BACKDROP = new Color(0.05, 0.07, 0.11)

/**
 * The look of the explorer: flat blue-grey frames and the pixel font, all on the texture of the font so the
 * interface draws in one batch.
 */
export function scribbleTheme(gpu: Gpu): Theme {
    const { font, white } = pixelFont(gpu)
    const flat = (r: number, g: number, b: number, a = 1) => NineSlice.flat(white, new Color(r, g, b, a))
    const looks = (): StateLooks => ({
        normal: flat(0.14, 0.2, 0.3), hovered: flat(0.22, 0.32, 0.46), pressed: flat(0.08, 0.12, 0.2),
        focused: flat(0.26, 0.36, 0.5), disabled: flat(0.12, 0.14, 0.18),
    })
    return {
        font, textScale: 1, white,
        textColor: new Color(0.92, 0.95, 1), disabledTextColor: new Color(0.45, 0.5, 0.58),
        focusRing: flat(1, 0.88, 0.4, 0.6),
        panel: { background: flat(0.08, 0.11, 0.17, 0.96), padding: 3 },
        button: { ...looks(), padding: 2 },
        slider: {
            track: flat(0.2, 0.22, 0.26), thumb: flat(0.8, 0.84, 0.9), thumbWidth: 4, width: 44, height: 8,
        },
        scrollbar: {
            track: flat(0.1, 0.13, 0.19), thumb: flat(0.36, 0.48, 0.66), thumbHover: flat(0.55, 0.7, 0.9),
            width: 4, minThumb: 6,
        },
        textInput: {
            background: flat(0, 0.02, 0.05), padding: 2, width: 60,
            cursorColor: new Color(), selectionColor: new Color(0.2, 0.4, 0.7),
        },
        menu: { background: flat(0.08, 0.11, 0.17), padding: 1, entry: { ...looks(), padding: 1 } },
        tooltip: { background: flat(0.03, 0.05, 0.08, 0.95), padding: 2 },
    }
}
