import { describe, expect, test } from "vitest"
import { PhaseStrip } from "@game/core-src/games/mecard/ui/hud/PhaseStrip"

import { uiSetup } from "../../../../fixtures/uiFixtures"

// --- Fixture builders ---

/** A strip on the preparation. */
function strip(): PhaseStrip {
    const made = new PhaseStrip(uiSetup().theme)
    made.step = "preparation"
    return made
}

// --- Tests ---

describe("PhaseStrip", () => {
    test("room enough → every step named", () => {
        expect(strip().namesIn(1000)).toEqual(["PIOCHE", "CHOIX", "PRÉPARATION", "UTILISABLES", "COMBAT"])
    })

    test("between the columns of an interface 480 wide → every step named", () => {
        expect(strip().namesIn(208)).toContain("UTILISABLES")
        expect(strip().namesIn(208)).toContain("COMBAT")
    })

    test("a width too narrow → the step shown alone keeps its name whole", () => {
        expect(strip().namesIn(100)).toEqual(["PI", "CH", "PRÉPARATION", "UT", "CO"])
    })
})
