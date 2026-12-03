import { visual } from "../../base/Visual"
import { arena, disc, hall, pillar, through } from "./builders"

const ROCK = visual("grotte")
const LAKE = visual("lac")

/** A small nook of the cave around a stalagmite, for the first fights. */
export const CAVE_NOOK = hall(ROCK, 6, 6, 1, [pillar(3, 3, 0.4)])

/** A cavern of rounded walls, its stalagmites scattered. */
export const STALAGMITE_CAVERN = arena(
    ROCK,
    through([1, 0], [7, 0], [9, 2], [9, 7], [7, 9], [2, 9], [0, 7], [0, 2]),
    [disc(3, 3.5, 0.6), disc(6, 5.5, 0.7)],
)

/** A tunnel that forks in the north into two arms, a stem going south. */
export const FORKED_TUNNEL = arena(ROCK, through(
    [0, 0], [3, 0], [4.5, 2.5], [6, 0], [9, 0], [9, 3], [6, 5.5], [6, 9], [3, 9], [3, 5.5], [0, 3],
))

/** A gallery around a lake of black water. */
export const UNDERGROUND_LAKE = hall(LAKE, 12, 12, 3, [pillar(6, 6, 2.5)])
