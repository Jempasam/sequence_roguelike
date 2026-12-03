import { describe, expect, test } from "vitest"
import { Gpu } from "@game/core-src/engine/gpu/Gpu"
import { InputSystem } from "@game/core-src/engine/input/InputSystem"
import { forestSourceOf } from "@game/core-src/games/botw/sim/forest/ForestSource"
import { forestOf } from "@game/core-src/games/botw/sim/forest/Forest"
import { chunkOf } from "@game/core-src/games/botw/sim/world/ChunkTerrain"
import { BotwGame } from "@game/core-src/games/botw/ui/BotwGame"
import type { ChunkShown } from "@game/core-src/games/botw/ui/BotwGame"
import { MIN_ROOF_DENSITY, roofDensity } from "@game/core-src/games/botw/ui/render/FarObjectRenderer"

import { fakeGfx, fakeGl } from "../../fixtures/fakeGl"
import { FakeInput } from "../../fixtures/fakeInput"

// --- Fixture builders ---

const FRAME = 1 / 60

/** How many rings of chunks around the traveler are watched. */
const WATCHED = 26

/** A painter that draws nothing, so the fades go on as in the game. */
const PAINTER = {
    model: () => {}, push: () => {}, pop: () => {}, setTint: () => {}, translate: () => {}, rotate: () => {},
} as never

/** What a chunk holds that something should always draw: a forest dense enough for a roof, buildings. */
interface Held {
    readonly forest: boolean
    readonly houses: boolean
}

/** Is what a chunk holds drawn by anything? */
function drawn(held: Held, shown: ChunkShown): boolean {
    if(shown.near) return true
    if(held.houses && !(shown.far === -1 || shown.town)) return false
    if(held.forest && !(shown.far !== null || shown.horizon)) return false
    return true
}

/**
 * Fly a game over a path from its spawn point, a frame at a time, and write down each chunk whose forest or
 * buildings were drawn a frame and by nothing the next.
 */
function holesAlong(path: (frame: number) => { x: number, y: number }, frames: number): string[] {
    const port = new FakeInput()
    const input = new InputSystem(port)
    const botw = new BotwGame(new Gpu(fakeGfx(fakeGl().gl)), input)
    const forests = forestSourceOf(botw.world)
    const helds = new Map<string, Held>()
    const heldAt = (cx: number, cy: number): Held => {
        const key = `${cx}:${cy}`
        let held = helds.get(key)
        if(!held){
            const forest = forestOf(botw.world.seed, cx, cy)
            const trees = forests.treesOf(1, cx, cy)
            held = {
                forest: trees > 0 && roofDensity(trees, forest.radius) >= MIN_ROOF_DENSITY,
                houses: botw.world.towns.buildingsOf(cx, cy).houses.length > 0,
            }
            helds.set(key, held)
        }
        return held
    }
    botw.player.flying = true
    const home = botw.world.spawnPoint()
    const before = new Map<string, ChunkShown>()
    const holes: string[] = []
    for(let frame = 0; frame < frames; frame++){
        const step = path(frame)
        const x = home.x + step.x
        const y = home.y + step.y
        botw.player.place(x, y, botw.world.height(x, y) + 120, 0)
        botw.update(input.beginFrame(FRAME), 16 / 9, FRAME)
        botw.drawFar(PAINTER)
        botw.draw(PAINTER)
        const { cx, cy } = chunkOf(x, y)
        for(let j = cy - WATCHED; j <= cy + WATCHED; j++){
            for(let i = cx - WATCHED; i <= cx + WATCHED; i++){
                const held = heldAt(i, j)
                if(!held.forest && !held.houses) continue
                const key = `${i}:${j}`
                const shown = botw.shownAt(i, j)
                const last = before.get(key)
                if(last && drawn(held, last) && !drawn(held, shown)){
                    const ring = Math.max(Math.abs(i - cx), Math.abs(j - cy))
                    holes.push(`frame ${frame} ring ${ring} ${JSON.stringify(held)} ${JSON.stringify(last)} → `
                        + JSON.stringify(shown))
                }
                before.set(key, shown)
            }
        }
    }
    botw.dispose()
    return holes
}

// --- Tests ---

describe("BotwGame coverage", () => {
    test("flying fast in a straight line → no forest nor building is ever drawn by nothing", () => {
        const holes = holesAlong(frame => ({ x: frame * 240 * FRAME, y: frame * 80 * FRAME }), 600)
        expect(holes.slice(0, 6)).toEqual([])
    }, 900_000)

    test("flying fast in a circle → no forest nor building is ever drawn by nothing", () => {
        const holes = holesAlong(frame => {
            const angle = frame * FRAME * 0.3
            return { x: Math.sin(angle) * 800, y: (1 - Math.cos(angle)) * 800 }
        }, 600)
        expect(holes.slice(0, 6)).toEqual([])
    }, 900_000)
})
