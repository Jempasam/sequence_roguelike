import type { InputFrame } from "../../../engine/input"
import { Box, Label, NineSlice, Panel, Paragraph } from "../../../engine/ui"
import type { Layer, Theme, UiRoot } from "../../../engine/ui"
import { Dictionary } from "../data/Dictionary"
import type { ReadFile } from "../data/Dictionary"
import { BACKDROP, DIM_TEXT } from "./scribbleTheme"
import { ScribbleScreen } from "./ScribbleScreen"

/**
 * The game of the dictionary of Super Scribblenauts: a screen to explore its words. It shows that the
 * dictionary is being read, then the explorer, or why it could not be read.
 */
export class ScribbleGame {


    /** The explorer, none until the dictionary is read. */
    public get screen(): ScribbleScreen|null { return this.#screen }

    /** What the dictionary is being read as: settles once the explorer is shown or the reading failed. */
    public readonly ready: Promise<void>

    constructor(
        public readonly theme: Theme,
        public readonly ui: UiRoot,
        read: ReadFile,
    ){
        this.#layer = ui.addLayer("scribble-status")
        this.#layer.content.add(new Panel(theme, {
            background: NineSlice.flat(theme.white, BACKDROP), padding: 0, interactive: false,
        }), { x: "stretch", y: "stretch" })
        this.#status("Lecture du dictionnaire…")
        this.ready = Dictionary.open(read).then(dictionary => {
            if(this.#disposed) return
            this.#screen = new ScribbleScreen(theme, ui, dictionary)
            this.#screen.visible = true
            this.#layer.content.visible = false
        }, (error: unknown) => {
            this.#status(`Le dictionnaire n'a pas pu être lu : ${String(error)}`, true)
        })
    }


    /** Run a frame: the interface reads the input, and the screen follows the size of the interface. */
    public frame(input: InputFrame, dt: number): void {
        this.ui.handle(input)
        this.#screen?.frame()
        this.ui.update(dt)
    }

    /** Free what the game holds on the GPU. */
    public dispose(): void {
        this.#disposed = true
        this.#screen?.dispose()
    }


    /** Show a text alone on the screen. */
    #status(text: string, failed = false): void {
        const box = new Box("column", { gap: 4, padding: 8, align: "stretch" })
        box.add(failed
            ? new Paragraph(this.theme, text)
            : new Label(this.theme, text, { color: DIM_TEXT, align: "center" }))
        const content = this.#layer.content
        if(this.#statusBox) content.remove(this.#statusBox)
        this.#statusBox = box
        content.add(box, { x: "start", y: "start" })
    }


    readonly #layer: Layer
    #screen: ScribbleScreen|null = null
    #statusBox: Box|null = null
    #disposed = false
}
