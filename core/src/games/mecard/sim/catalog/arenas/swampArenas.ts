import { visual } from "../../base/Visual"
import { arena, box, cells, disc, hall, pillar } from "./builders"

const MARSH = visual("marais")

/** A small hummock around a stump, for the first fights. */
export const SWAMP_NOOK = hall(MARSH, 6, 6, 1, [pillar(3, 3, 0.55)])

/** A round islet around the hut of a witch, stumps by the water. */
export const WITCH_ISLET = arena(
    MARSH, disc(4.5, 4.5, 4.5), [box(3.5, 3.5, 2, 2), disc(2, 2.8, 0.35), disc(6.5, 6.8, 0.35)],
)

/** A walkway on stilts, wide in the north, narrow to the south. */
export const STILT_WALKWAY = cells(MARSH, [
    ...Array<string>(4).fill("MMMMMMMMM"),
    ...Array<string>(5).fill("###MMM###"),
])

/** A pond of lilies, three pools to go round. */
export const LILY_POND = hall(
    MARSH, 12, 12, 2, [pillar(3.5, 6.5, 1.4), pillar(8.5, 4.5, 1.1), pillar(7.5, 9, 0.9)],
)
