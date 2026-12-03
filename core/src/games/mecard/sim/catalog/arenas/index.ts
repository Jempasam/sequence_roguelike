import type { FightArena } from "../../fight/FightType"

import * as Castle from "./castleArenas"
import * as Cave from "./caveArenas"
import * as Dojo from "./dojoArenas"
import * as Factory from "./factoryArenas"
import * as Forest from "./forestArenas"
import * as Graveyard from "./graveyardArenas"
import * as Harbor from "./harborArenas"
import * as Hell from "./hellArenas"
import * as Mine from "./mineArenas"
import * as Swamp from "./swampArenas"
import * as Tundra from "./tundraArenas"
import * as Volcano from "./volcanoArenas"

export * from "./castleArenas"
export * from "./caveArenas"
export * from "./dojoArenas"
export * from "./factoryArenas"
export * from "./forestArenas"
export * from "./graveyardArenas"
export * from "./harborArenas"
export * from "./hellArenas"
export * from "./mineArenas"
export * from "./swampArenas"
export * from "./tundraArenas"
export * from "./volcanoArenas"

/** Every arena of the catalog. */
export const ALL_ARENAS: readonly FightArena[] = [
    Castle, Cave, Dojo, Factory, Forest, Graveyard, Harbor, Hell, Mine, Swamp, Tundra, Volcano,
].flatMap(floor => Object.values(floor))
