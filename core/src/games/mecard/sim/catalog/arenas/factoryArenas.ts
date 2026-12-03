import { visual } from "../../base/Visual"
import { arena, box, disc, hall, pillar, ring } from "./builders"

const STEEL = visual("tole")

/** A small bay between two presses, for the first fights. */
export const FACTORY_NOOK = hall(STEEL, 6, 6, 1, [pillar(1.5, 3, 0.35), pillar(4.5, 3, 0.35)])

/** A hall crossed by two banks of conveyors, passable at their ends. */
export const ASSEMBLY_LINE = arena(STEEL, box(0, 0, 9, 9), [box(2, 3, 5, 1), box(2, 5, 5, 1)])

/** A round machine room around a great engine and four generators. */
export const ENGINE_ROOM = arena(STEEL, disc(6, 6, 6), [disc(6, 6, 1.5), ...ring(6, 6, 3.7, 4, 0.45, 0.125)])

/** A warehouse of two rows of shelves. */
export const WAREHOUSE = arena(STEEL, box(0, 0, 9, 9), [box(2, 3, 1, 3), box(6, 3, 1, 3)])
