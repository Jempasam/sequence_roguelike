import type { Painter } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"
import { drawText, textHeight, textWidth } from "./PixelFont"

/** What the heads-up display shows of the game. */
export interface HudInfo {
    /** Frames a second, smoothed. */
    fps: number

    /** Where the traveler is, in metres, and its height. */
    x: number
    y: number
    z: number

    /** The chunk it is in. */
    chunk: string

    /** Is it standing on the ground? */
    grounded: boolean

    /** How the ground is cut: the chunks drawn, their triangles, and how many at each level of detail. */
    chunks: number
    visible: number
    triangles: number
    groundLevels: readonly number[]
    objectLevels: readonly number[]

    /** The stamina left, from 0 to 1, and whether it is being spent. */
    stamina: number
    climbing: boolean

    /** What can be done with the object in reach, in French, or null. */
    prompt: string | null

    /** Is the traveler flying? */
    flying: boolean
}

const PANEL = new Color(0, 0, 0, 1)
const INK = new Color(1, 1, 0.9, 1)
const BAR_BACK = new Color(0.12, 0.14, 0.12, 1)
const BAR_FULL = new Color(0.45, 0.85, 0.35, 1)
const BAR_LOW = new Color(0.95, 0.35, 0.2, 1)

/** The tag shown while flying, with the key that ends the flight. */
const FLYING = "VOL (V)"

/**
 * The heads-up display: a stamina gauge, the prompt of what can be done, and a debug panel on request. It
 * draws in pixels of the screen, with the painter set to a camera in pixel space and no depth test.
 */
export class Hud {

    /** Is the debug panel shown? */
    public debug = false


    /** Draw the display. */
    public draw(painter: Painter, width: number, height: number, info: HudInfo): void {
        const scale = Math.max(1, Math.round(height / 360))
        this.#stamina(painter, width, height, info, scale)
        if(info.prompt) this.#prompt(painter, width, height, info.prompt, scale)
        if(info.flying) this.#flying(painter, width, scale)
        if(this.debug) this.#debug(painter, info, scale)
    }


    #stamina(painter: Painter, width: number, height: number, info: HudInfo, scale: number): void {
        // Only when it is not full, or being spent: a full gauge would be noise.
        if(info.stamina >= 0.999 && !info.climbing) return
        const barWidth = 60 * scale
        const barHeight = 4 * scale
        const x = Math.round((width - barWidth) / 2)
        const y = Math.round(height * 0.9)
        painter.setTint(BAR_BACK)
        painter.rect(x - scale, y - scale, barWidth + 2 * scale, barHeight + 2 * scale)
        painter.setTint(info.stamina < 0.25 ? BAR_LOW : BAR_FULL)
        painter.rect(x, y, Math.round(barWidth * Math.max(0, Math.min(1, info.stamina))), barHeight)
    }

    #prompt(painter: Painter, width: number, height: number, prompt: string, scale: number): void {
        const textScale = scale * 2
        const w = textWidth(prompt, textScale)
        const x = Math.round((width - w) / 2)
        const y = Math.round(height * 0.72)
        painter.setTint(PANEL)
        painter.rect(x - 4 * scale, y - 3 * scale, w + 8 * scale, textHeight(textScale) + 6 * scale)
        painter.setTint(INK)
        drawText(painter, prompt, x, y, textScale)
    }

    /** A tag at the top right of the screen while flying. */
    #flying(painter: Painter, width: number, scale: number): void {
        const textScale = scale * 2
        const w = textWidth(FLYING, textScale)
        const x = width - w - 8 * scale
        const y = 6 * scale
        painter.setTint(PANEL)
        painter.rect(x - 4 * scale, y - 3 * scale, w + 8 * scale, textHeight(textScale) + 6 * scale)
        painter.setTint(INK)
        drawText(painter, FLYING, x, y, textScale)
    }

    #debug(painter: Painter, info: HudInfo, scale: number): void {
        const lines = [
            `FPS ${Math.round(info.fps)}`,
            `POS ${info.x.toFixed(1)} ${info.y.toFixed(1)} ${info.z.toFixed(1)}`,
            `CHUNK ${info.chunk}${info.grounded ? "" : " (AIR)"}`,
            `CHUNKS ${info.visible}/${info.chunks}  TRIS ${info.triangles}`,
            `SOL LOD ${info.groundLevels.join("/")}`,
            `OBJETS LOD ${info.objectLevels.join("/")}`,
        ]
        const lineHeight = textHeight(scale * 2) + 3 * scale
        let width = 0
        for(const line of lines) width = Math.max(width, textWidth(line, scale * 2))
        painter.setTint(PANEL)
        painter.rect(4 * scale, 4 * scale, width + 8 * scale, lines.length * lineHeight + 4 * scale)
        painter.setTint(INK)
        lines.forEach((line, i) => drawText(painter, line, 8 * scale, 6 * scale + i * lineHeight, scale * 2))
    }
}
