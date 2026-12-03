import { describe, expect, test } from "vitest"
import { battleGrid, chainWidth, GAP, INFO_SHARE, MARGIN, sideWidth } from "@game/core/mecard/battle-grid"
import type { BattleNeeds, UiRect } from "@game/core/mecard/battle-grid"

// --- Fixture builders ---

/** Panels as tall as what the battle screen shows in them. */
const NEEDS: BattleNeeds = {
    actions: { width: 260, height: 105 }, chain: 90, portrait: { width: 60, height: 70 },
    info: null, units: null,
}

/** The sizes of the interface a screen may give. */
const SIZES = [[480, 270], [512, 288], [360, 270], [640, 360]] as const

function overlaps(a: UiRect, b: UiRect): boolean {
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

// --- Tests ---

describe.each(SIZES)("battleGrid at %d by %d", (width, height) => {
    const grid = battleGrid(width, height, NEEDS)
    const panels = [grid.portrait, grid.info, grid.actions, grid.units, grid.chain]

    test("no panel overlaps another", () => {
        panels.forEach((panel, index) => {
            for(const other of panels.slice(index + 1)) expect(overlaps(panel, other)).toBe(false)
        })
    })

    test("every panel lies inside the margins", () => {
        for(const panel of panels){
            expect(panel.left).toBeGreaterThanOrEqual(MARGIN)
            expect(panel.top).toBeGreaterThanOrEqual(MARGIN)
            expect(panel.right).toBeLessThanOrEqual(width - MARGIN)
            expect(panel.bottom).toBeLessThanOrEqual(height - MARGIN)
        }
    })

    test("the columns are as wide, and the chain reaches farther toward the middle", () => {
        expect(grid.info.right - grid.info.left).toBe(sideWidth(width))
        expect(grid.units.right - grid.units.left).toBe(sideWidth(width))
        expect(grid.chain.right - grid.chain.left).toBe(chainWidth(width))
        expect(grid.chain.left).toBeLessThan(grid.units.left)
    })

    test("the clear room lies under no panel", () => {
        for(const panel of panels) expect(overlaps(grid.clear, panel)).toBe(false)
    })
})

test("the panels over the bottom ones take what they leave", () => {
    const grid = battleGrid(480, 270, { ...NEEDS, portrait: null, actions: { width: 260, height: 200 } })
    expect(grid.info.bottom).toBe(grid.actions.top - GAP)
    expect(grid.units.bottom).toBe(grid.chain.top - GAP)
})

test("the actions folded → the panel over them is taller", () => {
    const open = battleGrid(480, 270, NEEDS)
    const folded = battleGrid(480, 270, { ...NEEDS, actions: { width: 100, height: 30 } })
    expect(folded.info.bottom).toBeGreaterThanOrEqual(open.info.bottom)
})

test("the units folded → as tall as their title", () => {
    const { units } = battleGrid(480, 270, { ...NEEDS, units: 30 })
    expect(units.bottom - units.top).toBe(30)
})

test("no chain → the units go down to the bottom", () => {
    const { units } = battleGrid(480, 270, { ...NEEDS, chain: 0 })
    expect(units.bottom).toBe(270 - MARGIN)
})

test("actions wider than the chain leaves → cut before it", () => {
    const grid = battleGrid(480, 270, { ...NEEDS, actions: { width: 1000, height: 105 } })
    expect(grid.actions.right).toBe(grid.chain.left - GAP)
})

test("a picture of the unit selected → the info under it", () => {
    const grid = battleGrid(480, 270, NEEDS)
    expect(grid.info.top).toBe(grid.portrait.bottom + GAP)
})

test("the info open with room enough → no taller than its share", () => {
    const { info } = battleGrid(640, 360, { ...NEEDS, actions: { width: 100, height: 30 } })
    expect(info.bottom - info.top).toBe(Math.floor(360 * INFO_SHARE))
})

test("the info simplified → as large as what it asks", () => {
    const { info } = battleGrid(480, 270, { ...NEEDS, info: { width: 9, height: 9 } })
    expect([info.right - info.left, info.bottom - info.top]).toEqual([9, 9])
})
