import { visual } from "../../base/Visual"
import { arena, cells, disc, hall, pillar, ring } from "./builders"

const WOOD = visual("sous-bois")

/** A small glade around a young tree, for the first fights. */
export const FOREST_NOOK = hall(WOOD, 6, 6, 1, [pillar(3, 3, 0.45)])

/** A round clearing, three trunks standing in it. */
export const CLEARING = arena(WOOD, disc(6, 6, 6), [disc(3, 4, 0.7), disc(9, 4.5, 0.75), disc(6, 9, 0.6)])

/** A circle of five great trunks. */
export const TRUNK_CIRCLE = arena(WOOD, disc(4.5, 4.5, 4.5), ring(4.5, 4.5, 2.4, 5, 0.45, 0.05))

/** A path that winds from the north to the south through the thickets. */
export const WINDING_PATH = cells(WOOD, [
    ...Array<string>(3).fill("MMMMMMMMM"),
    ...Array<string>(3).fill("##MMMMMMM"),
    ...Array<string>(3).fill("MMMMMMM##"),
])
