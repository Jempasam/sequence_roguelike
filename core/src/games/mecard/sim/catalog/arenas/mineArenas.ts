import { visual } from "../../base/Visual"
import { cells, hall, pillar } from "./builders"

const MINE = visual("galerie")

/** A small gallery between two props, for the first fights. */
export const MINE_NOOK = hall(MINE, 6, 6, 1, [pillar(1.5, 3, 0.35), pillar(4.5, 3, 0.35)])

/** The crossing of two galleries. */
export const CROSS_GALLERY = cells(MINE, [
    ...Array<string>(3).fill("###MMM###"),
    ...Array<string>(3).fill("MMMMMMMMM"),
    ...Array<string>(3).fill("###MMM###"),
])

/** An open pit dug in steps, a ring of floor around its hole. */
export const STEPPED_PIT = cells(MINE, [
    ...Array<string>(3).fill("MMMMMMMMMMMM"),
    "MMMMM##MMMMM",
    "MMMM####MMMM",
    ...Array<string>(2).fill("MMM######MMM"),
    "MMMM####MMMM",
    "MMMMM##MMMMM",
    ...Array<string>(3).fill("MMMMMMMMMMMM"),
])

/** A hall of ore carts between four props. */
export const CART_HALL = hall(
    MINE, 9, 9, 1, [pillar(3, 2.5, 0.35), pillar(6, 2.5, 0.35), pillar(3, 6.5, 0.35), pillar(6, 6.5, 0.35)],
)

/** A hall in the north and a narrow shaft going south of it. */
export const DEEP_GALLERY = cells(MINE, [
    ...Array<string>(5).fill("MMMMMMMMM"),
    ...Array<string>(6).fill("###MMM###"),
])
