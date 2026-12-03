import { describe, expect, test } from "vitest"
import type { Painter } from "@game/core-src/engine/gpu"
import { Hud } from "@game/core-src/games/botw/ui/hud/Hud"
import type { HudInfo } from "@game/core-src/games/botw/ui/hud/Hud"
import { drawText, textHeight, textWidth } from "@game/core-src/games/botw/ui/hud/PixelFont"

// --- Fixture builders ---

interface Rect { x: number, y: number, width: number, height: number }

/** A painter that only records the rectangles drawn and the tints set. */
function recorder(): { painter: Painter, rects: Rect[], tints: number } {
    const record = { rects: [] as Rect[], tints: 0 }
    const painter = {
        rect: (x: number, y: number, width: number, height: number) => {
            record.rects.push({ x, y, width, height })
        },
        setTint: () => record.tints++,
    } as unknown as Painter
    return { painter, ...record, get tints() { return record.tints } }
}

function info(overrides: Partial<HudInfo> = {}): HudInfo {
    return {
        fps: 60, x: 1, y: 2, z: 3, chunk: "0,0", grounded: true,
        chunks: 81, visible: 40, triangles: 100000, groundLevels: [9, 16, 24, 32], objectLevels: [9, 16, 56],
        stamina: 1, climbing: false, prompt: null, flying: false,
        ...overrides,
    }
}

// --- Tests ---

describe("PixelFont", () => {
    test("a text → as wide as its glyphs and their gaps", () => {
        expect(textWidth("", 2)).toBe(0)
        expect(textWidth("A", 1)).toBe(3)
        expect(textWidth("AB", 1)).toBe(7)
        expect(textWidth("AB", 3)).toBe(21)
        expect(textHeight(2)).toBe(10)
    })

    test("a space → draws nothing", () => {
        const { painter, rects } = recorder()
        drawText(painter, "   ", 0, 0, 2)
        expect(rects).toEqual([])
    })

    test("a letter → rectangles that all fit inside its cell", () => {
        const { painter, rects } = recorder()
        drawText(painter, "H", 10, 20, 2)
        expect(rects.length).toBeGreaterThan(0)
        for(const rect of rects){
            expect(rect.x).toBeGreaterThanOrEqual(10)
            expect(rect.x + rect.width).toBeLessThanOrEqual(10 + 6)
            expect(rect.y).toBeGreaterThanOrEqual(20)
            expect(rect.y + rect.height).toBeLessThanOrEqual(20 + 10)
        }
    })

    test("a lit run of pixels → one rectangle, not one a pixel", () => {
        const { painter, rects } = recorder()
        drawText(painter, "-", 0, 0, 1)
        expect(rects).toEqual([{ x: 0, y: 2, width: 3, height: 1 }])
    })

    test("lowercase → the same as capitals", () => {
        const a = recorder()
        const b = recorder()
        drawText(a.painter, "azerty 09", 0, 0, 1)
        drawText(b.painter, "AZERTY 09", 0, 0, 1)
        expect(a.rects).toEqual(b.rects)
    })

    test("a character without a glyph → a question mark, not a crash", () => {
        const a = recorder()
        const b = recorder()
        drawText(a.painter, "é", 0, 0, 1)
        drawText(b.painter, "?", 0, 0, 1)
        expect(a.rects).toEqual(b.rects)
    })

    test("the next letter → starts after the gap", () => {
        const { painter, rects } = recorder()
        drawText(painter, "II", 0, 0, 1)
        const second = rects.filter(rect => rect.x >= 4)
        expect(second.length).toBe(rects.length / 2)
    })
})

describe("Hud", () => {
    test("a full gauge and nothing to say → draws nothing", () => {
        const { painter, rects } = recorder()
        new Hud().draw(painter, 800, 600, info())
        expect(rects).toEqual([])
    })

    test("a gauge being spent → a bar, drawn inside its frame", () => {
        const { painter, rects } = recorder()
        new Hud().draw(painter, 800, 600, info({ stamina: 0.5, climbing: true }))
        expect(rects.length).toBe(2)
        const [frame, bar] = rects
        expect(bar.x).toBeGreaterThanOrEqual(frame.x)
        expect(bar.x + bar.width).toBeLessThanOrEqual(frame.x + frame.width)
        expect(bar.width).toBeCloseTo((frame.width - 2) * 0.5, -1)
    })

    test("a gauge beyond its limits → clamped to the frame", () => {
        const { painter, rects } = recorder()
        new Hud().draw(painter, 800, 600, info({ stamina: -3 }))
        expect(rects[1].width).toBe(0)
    })

    test("a prompt → text over a panel, centered", () => {
        const { painter, rects } = recorder()
        new Hud().draw(painter, 800, 600, info({ prompt: "E OUVRIR" }))
        const [panel] = rects
        expect(panel.x + panel.width / 2).toBeCloseTo(400, -1)
        expect(rects.length).toBeGreaterThan(5)
    })

    test("the debug panel → only when asked", () => {
        const hud = new Hud()
        const off = recorder()
        hud.draw(off.painter, 800, 600, info())
        hud.debug = true
        const on = recorder()
        hud.draw(on.painter, 800, 600, info())
        expect(off.rects.length).toBe(0)
        expect(on.rects.length).toBeGreaterThan(50)
    })

    test("the debug panel → stays on the screen of a small window", () => {
        const hud = new Hud()
        hud.debug = true
        const { painter, rects } = recorder()
        hud.draw(painter, 640, 360, info())
        for(const rect of rects){
            expect(rect.x).toBeGreaterThanOrEqual(0)
            expect(rect.x + rect.width).toBeLessThanOrEqual(640)
            expect(rect.y + rect.height).toBeLessThanOrEqual(360)
        }
    })
})
