import { visual } from "../../base/Visual"
import { arena, box, cells, disc, hall, pillar } from "./builders"

const DECK = visual("navire")
const HOLD = visual("cale")
const QUAY = visual("quai")
const TAVERN = visual("taverne")

/** A small stretch of quay around a bollard, for the first fights. */
export const HARBOR_NOOK = hall(QUAY, 6, 6, 1, [pillar(3, 3, 0.4)])

/** The deck of a galleon, pointed at the bow in the north, rounded at the stern, two masts, sea around. */
export const GALLEON_DECK = cells(DECK, [
    "####/M\\####",
    "###/MMM\\###",
    "##/MMMMM\\##",
    "#/MMMMMMM\\#",
    ...Array<string>(7).fill("#MMMMMMMMM#"),
    "#(MMMMMMM)#",
], [pillar(4.5, 5.5, 0.45), pillar(4.5, 8.5, 0.45)])

/** The hold of a ship, between its barrels. */
export const SHIP_HOLD = hall(HOLD, 7, 9, 1, [pillar(2, 4.5, 0.5), pillar(5, 4.5, 0.5)])

/** A quay along the water, with a leg of jetty going south. */
export const DOCKSIDE = cells(QUAY, [
    ...Array<string>(5).fill("MMMMMMMMM"),
    ...Array<string>(4).fill("MMMM#####"),
])

/** A tavern of a counter and round tables. */
export const TAVERN_ROOM = arena(
    TAVERN, box(0, 0, 9, 9), [box(1, 3, 4, 1), disc(6.8, 5, 0.55), disc(3, 6.5, 0.55)],
)
