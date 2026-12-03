import type { SheetStatus } from "../../../../consequence/CardSheet"
import type { Unit } from "../../../../battle/Unit"

import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** How many of some statuses a unit holds already. */
function held(statuses: readonly SheetStatus[], unit: Unit): number {
    return statuses.filter(({ type }) => unit.statuses.has(type)).length
}

/** The statuses the block puts on a unit that holds them as the round starts, ours included. */
export class StaleStatus implements Rule<null> {

    public start(): null {
        return null
    }

    public read(_: null, block: Block, world: World|null, __: unknown, tally: Tally): null {
        if(!world) return null
        let stale = held(block.sheet.self.statuses, world.scene.unit)
        for(const { unit, effect } of world.reached(block)) stale += held(effect.statuses, unit)
        tally.add("staleStatus", stale)
        return null
    }

    public end(): void {}
}
