import { visual } from "../../base/Visual"
import { arena, box, disc, hall, pillar, ring, through } from "./builders"

const ICE = visual("banquise")

/** A small floe around a block of ice, for the first fights. */
export const TUNDRA_NOOK = hall(ICE, 6, 6, 1, [pillar(3, 3, 0.55)])

/** A floe broken by a crack of water and a hole in the ice. */
export const BROKEN_FLOE = arena(
    ICE,
    through([1, 0], [5, 1], [9, 0], [9, 4], [8, 7], [5, 9], [1, 8], [0, 4]),
    [through([3, 3], [5, 4], [4, 5], [2, 4]), disc(6.5, 5, 0.5)],
)

/** A round camp of sleds and tents around a fire. */
export const SLED_CAMP = arena(
    ICE, disc(4.5, 4.5, 4.5), [disc(4.5, 4.5, 0.7), ...ring(4.5, 4.5, 2.7, 4, 0.4, 0.1)],
)

/** A field of ice split by a crevasse, passable only on its two sides. */
export const CREVASSE = arena(ICE, box(0, 0, 12, 12), [box(2.5, 5.5, 7, 1.2)])
