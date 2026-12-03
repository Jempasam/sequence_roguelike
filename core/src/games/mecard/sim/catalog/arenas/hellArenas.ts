import { visual } from "../../base/Visual"
import { arena, disc, hall, ngon, pillar, through } from "./builders"

const HELL = visual("enfer")

/** A small ledge of basalt in the fire, for the first fights. */
export const HELL_NOOK = hall(HELL, 6, 6, 1, [pillar(3, 3, 0.4)])

/** A round floor with a pentagon of black stone for a seal. */
export const PENTAGRAM_CIRCLE = arena(HELL, disc(6, 6, 6), [ngon(6, 6, 1.8, 5, -0.25)])

/** Two platforms in the lava, joined by a bridge of three meters. */
export const LAVA_BRIDGE = arena(HELL, through(
    [0, 0], [9, 0], [9, 4], [6, 4], [6, 7], [9, 7], [9, 11], [0, 11], [0, 7], [3, 7], [3, 4], [0, 4],
))

/** An arena of the damned, its corners cut, four spikes of obsidian. */
export const DAMNED_ARENA = hall(
    HELL, 9, 9, 2, [pillar(3, 3, 0.35), pillar(6, 3, 0.35), pillar(3, 6, 0.35), pillar(6, 6, 0.35)],
)
