import { visual } from "../../base/Visual"
import { arena, box, disc, hall, pillar, through } from "./builders"

const BASALT = visual("basalte")

/** A small shelf of basalt over the lava, for the first fights. */
export const VOLCANO_NOOK = hall(BASALT, 6, 6, 1, [pillar(3, 3, 0.5)])

/** The rim of a crater around its lake of lava. */
export const CRATER_RIM = arena(
    BASALT, disc(6, 6, 6), [disc(6, 6, 2.2), disc(2, 6, 0.5), disc(9.4, 3.5, 0.5), disc(9, 9, 0.45)],
)

/** A field of basalt cut across by a stream of lava, passable on its two sides. */
export const LAVA_FLOW = arena(BASALT, box(0, 0, 9, 9), [through([2, 3], [7, 5], [7, 6], [2, 4])])

/** A plateau of ash dotted with rocks. */
export const ASH_PLATEAU = hall(
    BASALT, 9, 9, 2, [pillar(2.5, 4, 0.6), pillar(6.5, 3, 0.65), pillar(5, 6.5, 0.5)],
)
