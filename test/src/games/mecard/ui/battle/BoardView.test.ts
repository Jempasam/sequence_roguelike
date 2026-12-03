import { describe, expect, test, vi } from "vitest"
import { visual } from "@game/core-src/games/mecard/sim/base/Visual"
import { templateShape } from "@game/core-src/games/mecard/sim/arena/templateShape"
import type { Color } from "@game/core-src/engine/math"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import * as Areas from "@game/core-src/games/mecard/sim/battle/area/Areas"
import { Box } from "@game/core-src/games/mecard/sim/battle/hitbox/Box"
import * as Previews from "@game/core-src/games/mecard/sim/battle/preview/Previews"
import { RANGE_COLOR } from "@game/core-src/games/mecard/sim/battle/previewColors"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { placeHazard } from "@game/core-src/games/mecard/sim/hazard/Hazard"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"
import { TIME_HEART } from "@game/core-src/games/mecard/sim/heart/subs/TimeHeartKind"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import { BattleScene } from "@game/core-src/games/mecard/ui/battle/BattleScene"
import { BoardView, drawOrder } from "@game/core-src/games/mecard/ui/battle/BoardView"
import { ArenaProjection } from "@game/core-src/games/mecard/ui/battle/scene/arenaProjection"
import type { SceneUnit } from "@game/core-src/games/mecard/ui/battle/BattleScene"

import { uiSetup } from "../../../../fixtures/uiFixtures"
import { battle, HEROES, MONSTERS, unit, withPillars } from "../../sim/fixtures"

// --- Fixture builders ---

/** Units with no pictures. */
const NO_SPRITES = { of: () => null, shade: null, rope: null } as unknown as
    ConstructorParameters<typeof BoardView>[3]

/** The room the arena is fitted in, in pixels of the world. */
const ROOM = { left: 0, top: 0, right: 70, bottom: 70 }

/** A board over a battle seen as a plan, fitted so that a point of the arena shows at `pixel`. */
function boardOn(on: Battle): {
    board: BoardView
    pixel: (x: number, y: number) => readonly [number, number]
} {
    const { theme } = uiSetup()
    const scene = new BattleScene()
    for(const each of on.units) scene.add(each)
    const board = new BoardView(theme.font, theme.white, scene, NO_SPRITES)
    board.tactical = true
    board.fit(on, ROOM)
    const { x: left, y: top } = board.groundAt(board.origin)
    const projection = ArenaProjection.tilted(ROOM)
    return {
        board,
        pixel: (x, y) => {
            const at = projection.toScreen(left + x * board.meter, top + y * board.meter)
            return [at.x, at.y]
        },
    }
}

// --- Tests ---

describe("drawOrder", () => {
    /** The units of a battle as its scene shows them, in the order they entered. */
    function shownOf(on: Battle): SceneUnit[] {
        const scene = new BattleScene()
        for(const each of on.units) scene.add(each)
        return scene.living
    }

    test("the lower on the arena, the later drawn, whatever the order of entry", () => {
        const on = battle()
        const low = unit(on, 3, 5)
        const high = unit(on, 3, 2, { team: MONSTERS })
        expect(drawOrder(shownOf(on)).map(shown => shown.unit)).toEqual([high, low])
    })

    test("a pillar drawn by its height among the others", () => {
        const on = withPillars(battle(), { center: new Vector2(3.5, 3), radius: 0.5 })
        const near = unit(on, 3, 5)
        const far = unit(on, 3, 1, { team: MONSTERS })
        const pillar = on.units.find(each => each.sprite?.visual === "units/pillar") as Unit
        expect(drawOrder(shownOf(on)).map(shown => shown.unit)).toEqual([far, pillar, near])
    })

    test("a body that takes no room → drawn under the units standing, even lower than them", () => {
        const on = battle()
        const hero = unit(on, 3, 2)
        const wind = on.place(hero, {
            sprite: visual("units/tornado"), name: "Tourbillon", at: new Vector2(3, 6), hearts: [new Heart(TIME_HEART)],
            tangible: false,
        }) as Unit
        expect(drawOrder(shownOf(on)).map(shown => shown.unit)).toEqual([wind, hero])
    })

    test("a body covering a zone → left to the ground, drawn before", () => {
        const on = battle()
        const hero = unit(on, 3, 3)
        placeHazard(on, hero, {
            sprite: visual("units/fire"), name: "Flammes", at: new Vector2(3, 3), zone: Areas.circle(new Vector2(3, 3), 1),
            hearts: [new Heart(TIME_HEART)],
        })
        expect(drawOrder(shownOf(on)).map(shown => shown.unit)).toEqual([hero])
    })
})

describe("BoardView.draw, tactical", () => {
    /** Units with a picture each, and a shade. */
    const PICTURE = { width: 12, height: 12 }
    const WITH_SPRITES = {
        of: () => PICTURE, look: () => ({ mode: null, lift: 0, tags: [], animation: null }),
        shade: PICTURE, rope: null, tether: () => null,
    } as unknown as ConstructorParameters<typeof BoardView>[3]

    /** Every call the board makes on a painter, by name, a picture of a unit told apart as `picture`. */
    function drawnBy(on: Battle, tactical: boolean): string[] {
        const { theme } = uiSetup()
        const scene = new BattleScene()
        for(const each of on.units) scene.add(each)
        const board = new BoardView(theme.font, theme.white, scene, WITH_SPRITES)
        board.tactical = tactical
        board.fit(on, ROOM)
        const calls: string[] = []
        const { gpu } = uiSetup()
        const painter = new Proxy({}, {
            get: (_, name) => name === "gpu" ? gpu : (...args: unknown[]) => {
                calls.push(args[0] === PICTURE ? "picture" : String(name))
                return args
            },
        }) as Parameters<BoardView["draw"]>[0]
        board.prepare(painter)
        board.draw(painter)
        return calls
    }

    test("the pictures are drawn when not tactical", () => {
        const on = battle()
        unit(on, 3, 3)
        expect(drawnBy(on, false)).toContain("picture")
    })

    test("no picture drawn, the hitbox of a hero and of a pillar", () => {
        const on = withPillars(battle(), { center: new Vector2(3.5, 3), radius: 0.5 })
        unit(on, 1, 5)
        const calls = drawnBy(on, true)
        expect(calls).not.toContain("picture")
        expect(calls.filter(name => name === "polygon").length).toBeGreaterThanOrEqual(2)
    })

    test("a boat that takes no room → its hitbox is drawn at rest and in the tactical view", () => {
        const on = battle()
        const hero = unit(on, 3, 2)
        on.place(hero, {
            sprite: visual("units/ship"), name: "Bateau", at: new Vector2(3, 6), hearts: [new Heart(TIME_HEART)],
            tangible: false, targetable: false, hitbox: new Box(3.2, 1.2),
        })
        const polygonsOf = (tactical: boolean): number => drawnBy(on, tactical).filter(name => name === "polygon").length
        // One for the hero, one for the boat.
        expect(polygonsOf(false)).toBe(2)
        expect(polygonsOf(true)).toBe(2)
    })
})

describe("the arena a board draws", () => {
    /** A floor of 7 by 7 with a wall of 3 by 1 across its middle, in a margin of one cell. */
    const ROWS = [
        "#########",
        "#MMMMMMM#",
        "#MMMMMMM#",
        "#MMMMMMM#",
        "#MM###MM#",
        "#MMMMMMM#",
        "#MMMMMMM#",
        "#MMMMMMM#",
        "#########",
    ]

    /** Pictures for the arena alone, no unit standing in these battles: of the cells of an arena, or not. */
    function pictured(width = 42, height = 24): ConstructorParameters<typeof BoardView>[3] {
        const picture = { texture: { width: 256, height: 256 }, x: 0, y: 0, width, height }
        const sprites = { of: () => picture, shade: null, rope: null }
        return sprites as unknown as ConstructorParameters<typeof BoardView>[3]
    }

    /** Something a board drew, with the color and the blend it drew it with. */
    interface Mark {
        readonly kind: string
        readonly args: readonly unknown[]
        readonly tint: readonly number[]
        readonly blend: string
        readonly depth: string
    }

    const DRAWN = ["rect", "sprite", "polygon", "multiLine", "multiModel"]

    function shaped(): Battle {
        return new Battle(Arena.shaped(templateShape(ROWS), visual("donjon-2d")), 1)
    }

    function boardFor(sprites = NO_SPRITES): BoardView {
        const { theme } = uiSetup()
        return new BoardView(theme.font, theme.white, new BattleScene(), sprites)
    }

    /** Everything a board draws, the painter keeping its state as a real one does. */
    function drawn(board: BoardView): Mark[] {
        const marks: Mark[] = []
        let state = { tint: [1, 1, 1, 1] as readonly number[], blend: "start", depth: "nearer-or-equal" }
        const saved: (typeof state)[] = []
        const { gpu } = uiSetup()
        const painter = new Proxy({}, {
            get: (_, name) => name === "gpu" ? gpu : (...args: unknown[]) => {
                if(name === "push") saved.push({ ...state })
                else if(name === "pop") state = saved.pop()!
                else if(name === "setBlend") state.blend = args[0] as string
                else if(name === "setDepthTest") state.depth = args[0] as string
                else if(name === "setTint"){
                    const { r, g, b, a } = args[0] as Color
                    state.tint = [r, g, b, a]
                } else if(DRAWN.includes(name as string)){
                    marks.push({ kind: name as string, args, ...state })
                }
            },
        }) as Parameters<BoardView["draw"]>[0]
        board.prepare(painter)
        board.draw(painter)
        return marks
    }

    const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6
    const gridOf = (marks: Mark[]): Mark[] => marks.filter(mark => {
        return mark.kind === "rect" && near(mark.tint[3], 0.35)
    })
    const outlineOf = (marks: Mark[]): Mark[] => marks.filter(mark => mark.kind === "multiLine")
    const kindsOf = (marks: Mark[]): string[] => [...new Set(marks.map(mark => mark.kind))]

    test("a preview over the arena → its layer laid after all that is tested by depth, in front of it", () => {
        const board = boardFor()
        board.fit(shaped(), ROOM)
        board.indicators = [Previews.polygon(Areas.circle(new Vector2(3, 3), 1), RANGE_COLOR)]
        const marks = drawn(board)
        const front = marks.filter(mark => mark.kind === "sprite" && mark.depth === "always")
        expect(front).toHaveLength(1)
        const ghost = marks.map(mark => mark.depth).lastIndexOf("farther")
        expect(ghost).toBeGreaterThanOrEqual(0)
        expect(marks.indexOf(front[0])).toBeGreaterThan(ghost)
    })

    test("fitted to another battle → the arena of that one is drawn", () => {
        const board = boardFor()
        board.fit(battle(), ROOM)
        expect(gridOf(drawn(board))).toHaveLength(12)
        board.fit(new Battle(new Arena(9, 9), 1), ROOM)
        expect(gridOf(drawn(board))).toHaveLength(16)
    })

    test("walls → no line of the grid along or across them", () => {
        const on = shaped()
        const board = boardFor()
        board.fit(on, ROOM)
        const { x: left, y: top } = board.groundAt(board.origin)
        const grid = gridOf(drawn(board))
        expect(grid.length).toBeGreaterThan(0)
        for(const { args } of grid){
            const [x, y, width, height] = args as number[]
            const upright = width === 1
            const line = ((upright ? x - left : y - top)) / board.meter
            const from = (upright ? y - top : x - left) / board.meter
            const to = from + (upright ? height : width) / board.meter
            for(let along = from + 0.5; along < to; along++){
                for(const side of [line - 0.5, line + 0.5]){
                    const at = upright ? new Vector2(side, along) : new Vector2(along, side)
                    expect(on.arena.shape!.floorAt(at), "line " + line + " at " + along).toBe(true)
                }
            }
        }
    })

    test("a shaped arena → the grid blended as over a plain square", () => {
        const board = boardFor(pictured())
        board.fit(battle(), ROOM)
        const square = gridOf(drawn(board))[0].blend
        board.fit(shaped(), ROOM)
        for(const line of gridOf(drawn(board))) expect(line.blend).toBe(square)
    })

    /** The lines drawn along closed sides: their corners, thickness and color. */
    function edgesOf(on: Battle, tactical: boolean): unknown[] {
        const board = boardFor()
        board.tactical = tactical
        board.fit(on, ROOM)
        return outlineOf(drawn(board)).map(({ args, tint }) => ({
            corners: (args[0] as unknown[]).length, thickness: args[1], white: tint[0] === 1 && tint[2] === 1,
        }))
    }

    const AROUND = { corners: 4, thickness: 3, white: false }
    const WALL = { corners: 4, thickness: 1, white: true }

    test.each([
        { arena: "a plain square", view: "normal", on: battle, edges: [] },
        { arena: "a plain square", view: "tactical", on: battle, edges: [AROUND] },
        { arena: "a shape with a wall", view: "normal", on: shaped, edges: [WALL] },
        { arena: "a shape with a wall", view: "tactical", on: shaped, edges: [AROUND, WALL] },
    ])("$arena in the $view view → its edges, the walls within it in white", ({ view, on, edges }) => {
        expect(edgesOf(on(), view === "tactical")).toEqual(edges)
    })

    test("a part of the room clear → shadows on the edges of the room, chevrons inside that part", () => {
        const board = boardFor()
        const room = { left: 0, top: 0, right: 200, bottom: 200 }
        board.fit(new Battle(new Arena(30, 30), 1), room, { left: 50, top: 20, right: 150, bottom: 180 })
        const marks = drawn(board)
        // The bands of a shadow are 3 pixels thick, along a whole side of the room.
        const bands = marks.filter(({ kind, args }) => {
            const [, , width, height] = args as number[]
            return kind === "rect" && (width === 3 && height === 200 || width === 200 && height === 3)
        })
        expect(bands).toHaveLength(4 * 6)
        expect(bands.map(({ args }) => args[0])).toEqual(expect.arrayContaining([0, 197]))
        const chevrons = outlineOf(marks)
        expect(chevrons).toHaveLength(4 * 2)
        for(const { args } of chevrons){
            for(const { x, y } of args[0] as { x: number, y: number }[]){
                expect(x >= 50 && x <= 150 && y >= 20 && y <= 180).toBe(true)
            }
        }
    })

    const modelsOf = (marks: Mark[]): unknown[] => {
        return marks.filter(mark => mark.kind === "multiModel").map(mark => mark.args[0])
    }

    test("a picture of the arena → what lies around and its grid, each replayed as models", () => {
        const board = boardFor(pictured())
        board.fit(shaped(), ROOM)
        expect(modelsOf(drawn(board))).toHaveLength(2)
    })

    test("a smaller arena after a larger one → rendered again, in smaller textures", () => {
        const board = boardFor()
        board.fit(new Battle(new Arena(20, 20), 1), ROOM)
        drawn(board)
        board.fit(battle(), { left: 0, top: 0, right: 40, bottom: 40 })
        expect(() => drawn(board)).not.toThrow()
    })

    test("drawn again in the same place → the same models, none recorded again", () => {
        const board = boardFor(pictured())
        board.fit(shaped(), ROOM)
        const [around, grid] = modelsOf(drawn(board))
        const again = modelsOf(drawn(board))
        expect(again[0]).toBe(around)
        expect(again[1]).toBe(grid)
    })

    test.each([
        { picture: "none", sprites: NO_SPRITES },
        { picture: "one of another size", sprites: pictured(20, 20) },
    ])("$picture for the arena → its floor and its walls flat, in the same shape", ({ sprites }) => {
        const board = boardFor(sprites)
        board.fit(shaped(), ROOM)
        const marks = drawn(board)
        expect(kindsOf(marks)).not.toContain("multiModel")
        expect(marks.filter(mark => mark.kind === "polygon")).toHaveLength(2)
    })

    test("a plain square with no picture of its own → the ground of the place drawn, none in the tactical view", () => {
        const board = boardFor(pictured())
        board.ground = visual("donjon-2d")
        board.fit(new Battle(new Arena(9, 9), 1), ROOM)
        expect(kindsOf(drawn(board))).toContain("multiModel")
        board.tactical = true
        expect(kindsOf(drawn(board))).not.toContain("multiModel")
    })

    test("a shaped arena → the veil of the fog goes past its box, over the room", () => {
        const board = boardFor(pictured())
        const veil = vi.spyOn(board.fog, "draw")
        board.fit(shaped(), ROOM)
        drawn(board)
        expect(veil.mock.lastCall![4]).toEqual(ROOM)
        board.tactical = true
        drawn(board)
        expect(veil.mock.lastCall![4]).toBeNull()
    })

    test("the tactical view → no picture of the arena, the same grid, and its edges", () => {
        const board = boardFor(pictured())
        board.fit(shaped(), ROOM)
        const normal = drawn(board)
        board.tactical = true
        const tactical = drawn(board)
        expect(kindsOf(normal)).toEqual(expect.arrayContaining(["multiModel"]))
        expect(kindsOf(tactical)).not.toContain("multiModel")
        expect(gridOf(tactical)).toEqual(gridOf(normal))
        expect(outlineOf(normal)).toHaveLength(1)
        expect(outlineOf(tactical)).toHaveLength(2)
    })
})

describe("BoardView.unitAt", () => {
    test("a hero, a foe and a pillar → each found under its own point", () => {
        const on = withPillars(battle(), { center: new Vector2(3.5, 3), radius: 0.5 })
        const hero = unit(on, 1, 5)
        const foe = unit(on, 6, 1, { team: MONSTERS })
        const pillar = on.units.find(each => each.sprite?.visual === "units/pillar") as Unit
        const { board, pixel } = boardOn(on)
        expect(board.unitAt(...pixel(1, 5))).toBe(hero)
        expect(board.unitAt(...pixel(6, 1))).toBe(foe)
        expect(board.unitAt(...pixel(3.5, 3))).toBe(pillar)
    })

    test("nothing there → none", () => {
        const on = battle()
        unit(on, 1, 5)
        const { board, pixel } = boardOn(on)
        expect(board.unitAt(...pixel(5, 3))).toBeNull()
    })

    test("a body that takes no room → found too, and a unit over it is not hidden", () => {
        const on = battle()
        const hero = unit(on, 3, 3)
        const zone = placeHazard(on, hero, {
            sprite: visual("units/fire"), name: "Flammes", at: new Vector2(3, 3), zone: Areas.circle(new Vector2(3, 3), 1.2),
            hearts: [new Heart(TIME_HEART)],
        }) as Unit
        const { board, pixel } = boardOn(on)
        expect(board.unitAt(...pixel(3, 3))).toBe(hero)
        expect(board.unitAt(...pixel(3.9, 3))).toBe(zone)
    })

    test("a clone → found as any unit", () => {
        const on = battle()
        const maker = unit(on, 3, 5)
        unit(on, 0.5, 0.5, { team: MONSTERS })
        on.startRound()
        const clone = on.cloneUnit(maker, [new Heart(RED_HEART)]) as Unit
        const { board, pixel } = boardOn(on)
        expect(board.unitAt(...pixel(clone.position.x, clone.position.y))).toBe(clone)
    })
})

describe("BoardView.unitAt, tilted", () => {
    /** Units with a picture each. */
    const PICTURED = {
        of: () => ({ width: 12, height: 12 }),
        look: () => ({ mode: null, lift: 0, tags: [], animation: null }),
        shade: null, rope: null,
    } as unknown as ConstructorParameters<typeof BoardView>[3]

    test("a click on the head of a standing picture, off its ground → the unit found", () => {
        const on = battle()
        const hero = unit(on, 3.5, 5)
        const scene = new BattleScene()
        scene.add(hero)
        const { theme } = uiSetup()
        const board = new BoardView(theme.font, theme.white, scene, PICTURED)
        board.fit(on, { left: 0, top: 0, right: 300, bottom: 300 })
        const [x, top] = board.heartsAnchor(hero)
        expect(top).toBeLessThan(board.positionOf(hero).y - hero.radius * board.meter)
        expect(board.unitAt(x, top + 2)).toBe(hero)
    })

    test("a unit with no picture → found by the ground where it shows", () => {
        const on = battle()
        const hero = unit(on, 1, 1)
        const scene = new BattleScene()
        scene.add(hero)
        const { theme } = uiSetup()
        const board = new BoardView(theme.font, theme.white, scene, NO_SPRITES)
        board.fit(on, ROOM)
        const at = board.positionOf(hero)
        expect(board.unitAt(at.x, at.y)).toBe(hero)
    })
})

describe("BoardView with an active camera", () => {
    /** A room an arena of 20 by 20 does not read well whole in: 12 pixels a meter, on its middle. */
    const SMALL = { left: 0, top: 0, right: 200, bottom: 200 }

    /** A hero in the middle of a large arena, and a foe in its far corner, out of the room. */
    function large(sightRange = Infinity) {
        const on = new Battle(new Arena(20, 20), 1)
        const hero = unit(on, 10, 10)
        const foe = unit(on, 19.5, 19.5, { team: MONSTERS })
        hero.stats.sightRange.base = sightRange
        const scene = new BattleScene()
        scene.resync(on)
        const { theme } = uiSetup()
        const board = new BoardView(theme.font, theme.white, scene, NO_SPRITES)
        board.sight.update(scene, HEROES, 0)
        board.fit(on, SMALL)
        return { board, hero, foe }
    }

    test("a unit in the room → found, one out of it → not, its point not showing", () => {
        const { board, hero, foe } = large()
        const near = board.positionOf(hero)
        const far = board.positionOf(foe)
        expect(board.unitAt(near.x, near.y)).toBe(hero)
        expect(board.shows(far)).toBe(false)
        expect(board.unitAt(far.x, far.y)).toBeNull()
    })

    test("a unit seen out of the room → marked on the edge, toward it", () => {
        const { board, foe } = large()
        expect(board.markAt(193, 193)).toBe(foe)
        expect(board.markAt(100, 100)).toBeNull()
    })

    test("a unit not seen out of the room → no mark", () => {
        const { board } = large(3)
        expect(board.markAt(193, 193)).toBeNull()
    })

    test("its terrain → the part of the arena in the room", () => {
        const { board } = large()
        const { x, y, width, height } = board.terrain
        expect([x, width]).toEqual([0, 200])
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y + height).toBeLessThanOrEqual(200)
    })
})
