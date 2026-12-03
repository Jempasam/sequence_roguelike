import { expect, test } from "vitest"
import createContext from "@kmamal/gl"
import { Camera, Gpu, Painter, ScreenSurface } from "@game/core-src/engine/gpu"
import { InputSystem } from "@game/core-src/engine/input/InputSystem"
import { Color } from "@game/core-src/engine/math"
import { BotwGame } from "@game/core-src/games/botw/ui/BotwGame"
import { BotwFrame } from "@game/core-src/games/botw/ui/render/BotwFrame"
import { fadeTint } from "@game/core-src/games/botw/ui/render/Crossfade"
import { Ssao } from "@game/core-src/games/botw/ui/render/Ssao"

import { FakeInput } from "../../fixtures/fakeInput"

// --- Tests ---

const WIDTH = 320
const HEIGHT = 180
const context = createContext(WIDTH, HEIGHT)

test.skipIf(!context)("a real WebGL 1 context → every shader compiles, and a frame has the sky, land and more", () => {
    const gl = context as unknown as WebGLRenderingContext
    const gfx = { gl, width: WIDTH, height: HEIGHT, pixelRatio: 1, onResize: () => {}, present: () => {} }
    const gpu = new Gpu(gfx as never)
    const screen = new ScreenSurface(gpu)
    const painter = new Painter(gpu, screen)
    const input = new InputSystem(new FakeInput())
    const game = new BotwGame(gpu, input)
    const hud = Camera.pixelSpace(WIDTH, HEIGHT)
    const passes = new BotwFrame(gpu)
    // The occlusion is not run here, where no depth can be read, but its shaders must compile.
    new Ssao(gpu).dispose()
    for(let frame = 0; frame < 20; frame++){
        game.update(input.beginFrame(1 / 60), WIDTH / HEIGHT, 1 / 60)
        passes.draw(painter, screen, hud, game)
        gpu.flush()
    }
    expect(gl.getError()).toBe(gl.NO_ERROR)
    const pixels = new Uint8Array(WIDTH * HEIGHT * 4)
    gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    const colors = new Set<number>()
    for(let i = 0; i < pixels.length; i += 4 * 7){
        colors.add((pixels[i] >> 3) << 10 | (pixels[i + 1] >> 3) << 5 | pixels[i + 2] >> 3)
    }
    expect(colors.size).toBeGreaterThan(100)

    // A FADE KEEPS THE COLORS OF THE PIXELS IT KEEPS, BUT WHERE THE OBJECTS FADE ON THEIR OWN //
    const near = (tint: Color): Uint8Array => {
        screen.clear(BACKGROUND, true)
        screen.camera = game.camera
        painter.push()
        painter.setTint(tint)
        game.draw(painter)
        painter.pop()
        gpu.flush()
        const read = new Uint8Array(WIDTH * HEIGHT * 4)
        gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, read)
        return read
    }
    const whole = near(new Color(1, 1, 1, 1))
    const faded = near(fadeTint(0.5, true, new Color()))
    let kept = 0
    let drawn = 0
    let wrong = 0
    for(let i = 0; i < whole.length; i += 4){
        if(isBackground(whole, i)) continue
        drawn++
        if(isBackground(faded, i)) continue
        kept++
        if([0, 1, 2].some(c => Math.abs(faded[i + c] - whole[i + c]) > 2)) wrong++
    }
    expect(drawn).toBeGreaterThan(1000)
    expect(kept / drawn).toBeGreaterThan(0.3)
    expect(kept / drawn).toBeLessThan(0.7)
    expect(wrong / kept).toBeLessThan(0.05)
    passes.dispose()
    game.dispose()
}, 120000)

const BACKGROUND = new Color(1, 0, 1, 1)

function isBackground(pixels: Uint8Array, i: number): boolean {
    return pixels[i] === 255 && pixels[i + 1] === 0 && pixels[i + 2] === 255
}
