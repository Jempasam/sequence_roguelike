import { describe, expect, test } from "vitest"
import { DETAIL_ICON_SIZE, Simplifiable } from "@game/core-src/engine/ui/widget/Simplifiable"
import { Label } from "@game/core-src/engine/ui/widget/Label"

import { uiSetup } from "../../../fixtures/uiFixtures"

// --- Fixture builders ---

/** A simplifiable over a label, with another label for its simplified content when asked, and its toggles. */
function simplifiable({ reducible = false, simplified = false } = {}) {
    const { theme } = uiSetup()
    const content = new Label(theme, "content")
    const small = new Label(theme, "small")
    const widget = new Simplifiable(theme, () => content, {
        simplified, ...reducible && { reduced: () => small },
    })
    const told: boolean[] = []
    widget.onToggle = each => told.push(each)
    return { widget, content, small, told }
}

// --- Tests ---

describe("Simplifiable", () => {
    test("made → its whole content shown", () => {
        const { widget, content } = simplifiable()
        expect(widget.shown).toBe(content)
    })

    test("clicked with nothing for the simplified view → the button alone, each click told", () => {
        const { widget, content, told } = simplifiable()
        widget.button.onActivate!()
        expect(widget.shown).toBeNull()
        widget.button.onActivate!()
        expect(widget.shown).toBe(content)
        expect(told).toEqual([true, false])
    })

    test("clicked with a simplified content → that one shown", () => {
        const { widget, small } = simplifiable({ reducible: true })
        widget.button.onActivate!()
        expect(widget.shown).toBe(small)
    })

    test("no title and simplified → as wide as its icon and the room around it", () => {
        const { widget } = simplifiable({ simplified: true })
        expect(widget.measure(Infinity).preferredWidth).toBe(DETAIL_ICON_SIZE + 2)
    })
})
