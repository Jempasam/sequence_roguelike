import type { Battle } from "../battle/Battle"
import type { Unit, UnitSpec } from "../battle/Unit"

/** Something whose consequences are measured, tried by the unit holding it. */
export interface Subject {
    /** What tells it from the others. */
    key(): string

    /** What its holder enters the battle with, from what it would enter with without it. */
    equip(spec: UnitSpec): UnitSpec

    /** Have its holder play it, as the first round is prepared. */
    start(battle: Battle, holder: Unit): void

    /** What it does more just before a stimulus is tried, once its holder has played. Nothing by default. */
    act?(battle: Battle, holder: Unit): void
}
