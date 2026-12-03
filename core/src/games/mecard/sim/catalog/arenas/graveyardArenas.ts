import { visual } from "../../base/Visual"
import { arena, cells, disc, hall, pillar, ring } from "./builders"

const GRAVES = visual("cimetiere")
const CRYPT = visual("caveau")

/** A small corner of the graveyard between two tombstones, for the first fights. */
export const GRAVEYARD_NOOK = hall(GRAVES, 6, 6, 1, [pillar(1.5, 3, 0.3), pillar(4.5, 3, 0.3)])

/** A chapel nave crossed by a transept, two pillars at the crossing. */
export const CHAPEL_NAVE = cells(CRYPT, [
    ...Array<string>(4).fill("##MMMMM##"),
    ...Array<string>(3).fill("MMMMMMMMM"),
    ...Array<string>(5).fill("##MMMMM##"),
], [pillar(3, 5.5, 0.4), pillar(6, 5.5, 0.4)])

/** A graveyard of rows of tombstones. */
export const GRAVEYARD = hall(GRAVES, 9, 9, 1, [
    pillar(2.5, 3, 0.35), pillar(6.5, 3, 0.35), pillar(2.5, 6, 0.35), pillar(6.5, 6, 0.35),
])

/** A round ossuary, a stack of bones in the middle and niches around. */
export const OSSUARY = arena(
    CRYPT, disc(4.5, 4.5, 4.5), [disc(4.5, 4.5, 0.8), ...ring(4.5, 4.5, 2.7, 4, 0.35, 0.125)],
)

/** Catacombs cut by two walls, to go round. */
export const CATACOMBS = cells(CRYPT, [
    ...Array<string>(2).fill("MMMMMMMMM"),
    "MM####MMM",
    ...Array<string>(3).fill("MMMMMMMMM"),
    "MMM####MM",
    ...Array<string>(2).fill("MMMMMMMMM"),
])
