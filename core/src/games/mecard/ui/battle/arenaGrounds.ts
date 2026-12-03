import { visual } from "../../sim/base/Visual"
import type { Visual } from "../../sim/base/Visual"

/** The arena picture of the ground of each floor, by the key of its parallax. */
const FLOOR_GROUNDS: Readonly<Record<string, string>> = {
    castle: "donjon",
    cave: "grotte",
    dojo: "tatami",
    factory: "tole",
    forest: "sous-bois",
    graveyard: "cimetiere",
    harbor: "quai",
    hell: "enfer",
    mine: "galerie",
    swamp: "marais",
    tundra: "banquise",
    volcano: "basalte",
}

/** The ground of a battle fought nowhere known. */
const DEFAULT_GROUND = "donjon"

/**
 * The look of the ground of a place, for an arena that has none of its own.
 *
 * @param parallax - The parallax of the place, none for a battle fought nowhere.
 */
export function groundOf(parallax: Visual|null = null): Visual {
    return visual(parallax && FLOOR_GROUNDS[parallax.visual] || DEFAULT_GROUND)
}
