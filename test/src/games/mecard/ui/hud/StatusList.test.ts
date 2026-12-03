import { describe, expect, test, vi } from "vitest"
import { BattleScene } from "@game/core-src/games/mecard/ui/battle/BattleScene"
import { StatusList } from "@game/core-src/games/mecard/ui/hud/StatusList"
import type { UiRect } from "@game/core-src/games/mecard/ui/hud/BattleGrid"

import { BURN } from "@game/core-src/games/mecard/sim/status/subs/Burn"

import { uiSetup } from "../../../../fixtures/uiFixtures"
import { battle, unit } from "../../sim/fixtures"

// --- Fixture builders ---

const PICTURE: UiRect = { left: 4, top: 4, right: 64, bottom: 80 }

/** Where the list of a unit with a status is laid, with a panel under the picture. */
function placedOver(under: UiRect): { offsetX: number, offsetY: number } {
    const setup = uiSetup()
    const on = battle()
    const hero = unit(on, 1, 5)
    on.applyStatus(hero, BURN, 1)
    const scene = new BattleScene()
    scene.add(hero)
    const layer = setup.ui.addLayer("status")
    const bare = { of: () => null, icon: () => null }
    const sprites = bare as unknown as ConstructorParameters<typeof StatusList>[2]
    const list = new StatusList(setup.theme, layer, sprites, () => {}, () => {})
    list.rebuild(hero, scene)
    const moved = vi.spyOn(layer.content, "setSlot")
    list.place(PICTURE, under)
    return moved.mock.lastCall![1] as { offsetX: number, offsetY: number }
}

// --- Tests ---

describe("StatusList.place", () => {
    test("a list ending over the panel under the picture → right of the picture, level with its top", () => {
        expect(placedOver({ left: 4, top: 150, right: 90, bottom: 170 })).toEqual({ offsetX: 67, offsetY: 4 })
    })

    test("a list going down over an open panel → right of that panel", () => {
        expect(placedOver({ left: 4, top: 5, right: 90, bottom: 170 })).toEqual({ offsetX: 93, offsetY: 4 })
    })
})
