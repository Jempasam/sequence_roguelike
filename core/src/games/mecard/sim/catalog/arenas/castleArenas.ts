import { visual } from "../../base/Visual"
import { arena, box, hall, pillar } from "./builders"

const KEEP = visual("donjon")
const WALL = visual("rempart")

/** A small guardroom around a column, for the first fights. */
export const GUARDROOM = hall(KEEP, 6, 6, 1, [pillar(3, 3, 0.4)])

/** A courtyard around a fountain, a column on each side. */
export const COURTYARD = hall(
    KEEP, 9, 9, 1, [pillar(1.9, 4.5, 0.35), pillar(7.1, 4.5, 0.35), pillar(4.5, 4.5, 0.8)],
)

/** A long throne room between two rows of columns. */
export const THRONE_ROOM = hall(KEEP, 9, 12, 0, [
    pillar(2.5, 4, 0.45), pillar(6.5, 4, 0.45), pillar(2.5, 8, 0.45), pillar(6.5, 8, 0.45),
])

/** A walk along the ramparts, around the void of the keep. */
export const RAMPART_WALK = arena(WALL, box(0, 0, 9, 9), [box(3, 3, 3, 3)])
