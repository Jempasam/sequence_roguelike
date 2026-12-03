import { describe, expect, it } from "vitest"
import type { Model, Painter } from "@game/core-src/engine/gpu"
import { Color } from "@game/core-src/engine/math"
import { Crossfade, FADE_SECONDS, fadeTint } from "@game/core-src/games/botw/ui/render/Crossfade"

/** A model that only knows whether it was freed. */
function fakeModel(): Model & { freed: boolean } {
    const model = { freed: false, dispose(){ model.freed = true } }
    return model as unknown as Model & { freed: boolean }
}

/** A painter that writes down each model drawn with the alpha of its tint. */
function fakePainter(): { painter: Painter, drawn: [Model, number][] } {
    const drawn: [Model, number][] = []
    let alpha = 1
    const stack: number[] = []
    const painter = {
        push(){ stack.push(alpha) },
        pop(){ alpha = stack.pop() ?? 1 },
        setTint(tint: Color){ alpha = tint.a },
        model(model: Model){ drawn.push([model, alpha]) },
    }
    return { painter: painter as unknown as Painter, drawn }
}

describe("fadeTint", () => {
    it("a share coming in → a positive alpha, going out → the negative one", () => {
        expect(fadeTint(0.25, true, new Color()).a).toBe(0.25)
        expect(fadeTint(0.25, false, new Color()).a).toBe(-0.25)
    })

    it("a share of 0 → never an alpha of 0, a whole share → opaque", () => {
        expect(Math.abs(fadeTint(0, true, new Color()).a)).toBeGreaterThan(0)
        expect(fadeTint(0, false, new Color()).a).toBeLessThan(0)
        expect(fadeTint(2, false, new Color()).a).toBe(1)
    })
})

describe("Crossfade", () => {
    it("new models → drawn with the old ones, faded oppositely, then the old ones freed", () => {
        const fade = new Crossfade()
        const old = fakeModel()
        const next = fakeModel()
        fade.replace([old], false)
        fade.replace([next])
        const { painter, drawn } = fakePainter()
        fade.draw(painter, 10)
        fade.draw(painter, 10 + FADE_SECONDS / 2)
        expect(drawn.slice(2).map(([model]) => model)).toEqual([next, old])
        expect(drawn[2][1]).toBeCloseTo(0.5)
        expect(drawn[3][1]).toBeCloseTo(-0.5)
        expect(old.freed).toBe(false)
        fade.draw(painter, 10 + FADE_SECONDS)
        expect(old.freed).toBe(true)
        expect(drawn.at(-1)).toEqual([next, 1])
        expect(fade.fading).toBe(false)
    })

    it("the fade → starts at the first draw, not at the replacement", () => {
        const fade = new Crossfade()
        const model = fakeModel()
        fade.replace([model])
        const { painter, drawn } = fakePainter()
        fade.draw(painter, 100)
        expect(drawn[0][1]).toBeLessThan(0.01)
    })

    it("a replacement during a fade → the models going out freed at once", () => {
        const fade = new Crossfade()
        const first = fakeModel()
        const second = fakeModel()
        fade.replace([first])
        fade.replace([second])
        fade.replace([fakeModel()])
        expect(second.freed).toBe(false)
        expect(first.freed).toBe(true)
    })

    it("settled while hidden → the old models freed and the new ones opaque at the next draw", () => {
        const fade = new Crossfade()
        const old = fakeModel()
        const next = fakeModel()
        fade.replace([old], false)
        fade.replace([next])
        fade.settle()
        expect(old.freed).toBe(true)
        const { painter, drawn } = fakePainter()
        fade.draw(painter, 0)
        expect(drawn).toEqual([[next, 1]])
    })

    it("a replacement without fade → the old models freed and the new ones opaque", () => {
        const fade = new Crossfade()
        const old = fakeModel()
        const next = fakeModel()
        fade.replace([old])
        fade.replace([next], false)
        expect(old.freed).toBe(true)
        const { painter, drawn } = fakePainter()
        fade.draw(painter, 0)
        expect(drawn).toEqual([[next, 1]])
    })
})
