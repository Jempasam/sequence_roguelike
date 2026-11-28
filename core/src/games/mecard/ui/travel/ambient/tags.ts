import type { FloorType } from "../../../sim/floor/Floor"
import { CASTLE_FLOOR } from "../../../sim/floor/subs/CastleFloor"
import { CAVE_FLOOR } from "../../../sim/floor/subs/CaveFloor"
import { DOJO_FLOOR } from "../../../sim/floor/subs/DojoFloor"
import { FACTORY_FLOOR } from "../../../sim/floor/subs/FactoryFloor"
import { FOREST_FLOOR } from "../../../sim/floor/subs/ForestFloor"
import { GRAVEYARD_FLOOR } from "../../../sim/floor/subs/GraveyardFloor"
import { HARBOR_FLOOR } from "../../../sim/floor/subs/HarborFloor"
import { HELL_FLOOR } from "../../../sim/floor/subs/HellFloor"
import { MINE_FLOOR } from "../../../sim/floor/subs/MineFloor"
import { SWAMP_FLOOR } from "../../../sim/floor/subs/SwampFloor"
import { TUNDRA_FLOOR } from "../../../sim/floor/subs/TundraFloor"
import { VOLCANO_FLOOR } from "../../../sim/floor/subs/VolcanoFloor"

/**
 * What a floor is like for its ambient effects. An effect asks for the words it needs and refuses the ones
 * it cannot stand, see {@link matchesTags}.
 *
 * - `INDOOR`: under a roof or the ground, with no sky.
 * - `HOSTILE`: where no living thing makes its home.
 * - `HUMID`, `TEMPERATE`, `COLD`: the weather of the floor.
 * - `FIRE`, `WATER`, `SEA`, `ICE`, `ROCK`, `DARK`, `WOOD`, `FLOWER`, `JAPAN`, `DEATH`, `MACHINE`, `MAGIC`:
 *   what the floor is made of or holds.
 */
export type FloorTag =
    | "INDOOR" | "HOSTILE" | "HUMID" | "TEMPERATE" | "COLD" | "FIRE" | "WATER" | "SEA" | "ICE" | "ROCK" | "DARK"
    | "WOOD" | "FLOWER" | "JAPAN" | "DEATH" | "MACHINE" | "MAGIC"

/** The words of each sort of floor. */
const FLOOR_TAGS: readonly { readonly floor: FloorType, readonly tags: readonly FloorTag[] }[] = [
    { floor: HELL_FLOOR, tags: ["FIRE", "DEATH", "MAGIC", "HOSTILE"] },
    { floor: VOLCANO_FLOOR, tags: ["FIRE", "ROCK", "HOSTILE"] },
    { floor: FACTORY_FLOOR, tags: ["INDOOR", "FIRE", "MACHINE"] },
    { floor: MINE_FLOOR, tags: ["INDOOR", "ROCK", "DARK", "MACHINE"] },
    { floor: CAVE_FLOOR, tags: ["INDOOR", "ROCK", "DARK"] },
    { floor: CASTLE_FLOOR, tags: ["INDOOR", "TEMPERATE", "MAGIC", "DEATH", "DARK"] },
    { floor: DOJO_FLOOR, tags: ["TEMPERATE", "JAPAN", "FLOWER"] },
    { floor: FOREST_FLOOR, tags: ["TEMPERATE", "WOOD", "FLOWER", "MAGIC"] },
    { floor: SWAMP_FLOOR, tags: ["HUMID", "WATER", "DEATH", "WOOD"] },
    { floor: GRAVEYARD_FLOOR, tags: ["HUMID", "DEATH", "MAGIC", "DARK"] },
    { floor: HARBOR_FLOOR, tags: ["HUMID", "SEA", "MACHINE"] },
    { floor: TUNDRA_FLOOR, tags: ["COLD", "ICE"] },
]

/**
 * The words of a sort of floor. A sort with the same look as another one, such as a workshop dug like a cave,
 * has the words of that one.
 */
export function tagsOf(floor: FloorType): readonly FloorTag[] {
    return FLOOR_TAGS.find(each => each.floor.look === floor.look)?.tags ?? []
}

/** Does a sort of floor have at least one of the words needed, when any, and none of the refused ones? */
export function matchesTags(
    floor: FloorType,
    needs: readonly FloorTag[]|undefined,
    without: readonly FloorTag[]|undefined,
): boolean {
    const tags = tagsOf(floor)
    if(needs && !needs.some(each => tags.includes(each))) return false
    if(without && without.some(each => tags.includes(each))) return false
    return true
}
