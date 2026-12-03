import { DamageType } from "../battle/DamageType"

import type { Stimulus } from "./Stimulus"
import { Blow } from "./subs/stimulus/Blow"
import { OwnMove } from "./subs/stimulus/OwnMove"
import { OwnStrike } from "./subs/stimulus/OwnStrike"
import { Passing } from "./subs/stimulus/Passing"
import { Shot } from "./subs/stimulus/Shot"
import { Shove } from "./subs/stimulus/Shove"

/** Everything done to the holder of a subject to see what it answers. */
export const STIMULI: readonly Stimulus[] = [
    ...DamageType.ALL.flatMap(nature => [new Blow("front", nature), new Blow("back", nature)]),
    new Shot(), new Shove(), new OwnMove(), new OwnStrike(), new Passing(),
]
