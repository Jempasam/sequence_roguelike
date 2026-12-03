import { describe, expect, test, vi } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { BattleScene } from "@game/core-src/games/mecard/ui/battle/BattleScene"
import { UnitFigure } from "@game/core-src/games/mecard/ui/hud/UnitFigure"

import { uiSetup } from "../../../../fixtures/uiFixtures"
import { battle, unit } from "../../sim/fixtures"

// --- Fixture builders ---

/** The figure of a unit as its scene shows it, and the calls to draw it again. */
function figureOf() {
    const { theme } = uiSetup()
    const on = battle()
    const hero = unit(on, 1, 5)
    const scene = new BattleScene()
    scene.add(hero)
    const sprites = { of: () => null, shade: null } as unknown as ConstructorParameters<typeof UnitFigure>[1]
    const figure = new UnitFigure(theme, sprites, scene, hero)
    return { figure, shown: scene.of(hero)!, redrawn: vi.spyOn(figure, "invalidate") }
}

// --- Tests ---

describe("UnitFigure.sync", () => {
    test("nothing changed → not drawn again", () => {
        const { figure, redrawn } = figureOf()
        figure.sync()
        expect(redrawn).not.toHaveBeenCalled()
    })

    test("the unit turned by the scene → drawn again, once", () => {
        const { figure, shown, redrawn } = figureOf()
        shown.direction = new Vector2(1, 0)
        shown.flash = 0.5
        figure.sync()
        figure.sync()
        expect(redrawn).toHaveBeenCalledTimes(1)
    })
})
