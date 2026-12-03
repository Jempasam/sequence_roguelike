import { visual } from "../../base/Visual"
import { arena, box, hall, pillar, through } from "./builders"

const TATAMI = visual("tatami")
const GARDEN = visual("jardin")

/** A small room of mats, for the first fights. */
export const DOJO_NOOK = hall(TATAMI, 6, 6, 1)

/** A training hall between four wooden pillars. */
export const TRAINING_HALL = hall(
    TATAMI, 9, 9, 0,
    [pillar(2.5, 2.5, 0.35), pillar(6.5, 2.5, 0.35), pillar(2.5, 6.5, 0.35), pillar(6.5, 6.5, 0.35)],
)

/** A garden of raked gravel and rocks. */
export const ZEN_GARDEN = hall(
    GARDEN, 9, 9, 2, [pillar(2.5, 3, 0.5), pillar(6.5, 2.5, 0.65), pillar(5.5, 6.5, 0.55)],
)

/** An octagonal pavilion around a raised dais. */
export const PAVILION = arena(
    TATAMI,
    through([3, 0], [9, 0], [12, 3], [12, 9], [9, 12], [3, 12], [0, 9], [0, 3]),
    [box(5, 5, 2, 2)],
)
