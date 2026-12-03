import type { StatusType } from "../../../../status/Status"

import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"

/** The kinds of status the blocks before put on the foes and on our side. */
interface Put {
    readonly foes: readonly StatusType[]
    readonly allies: readonly StatusType[]
}

const NONE: Put = { foes: [], allies: [] }

/** The kinds of status a block puts on a side that none of the blocks before put on it already. */
function fresh(put: readonly StatusType[], kinds: readonly StatusType[]): StatusType[] {
    return kinds.filter((kind, at) => !put.includes(kind) && kinds.indexOf(kind) === at)
}

/** A status put twice on the same side by a chain: the second one is wasted. */
export class RoughStatus implements Rule<Put> {

    public start(): Put {
        return NONE
    }

    public read(before: Put, { sheet }: Block, _: unknown, __: unknown, tally: Tally): Put {
        const onFoes = sheet.foe.flatMap(effect => effect.statuses.map(({ type }) => type))
        const onAllies = [...sheet.self.statuses, ...sheet.ally.flatMap(effect => effect.statuses)]
            .map(({ type }) => type)
        if(onFoes.length === 0 && onAllies.length === 0) return before
        const newFoes = fresh(before.foes, onFoes)
        const newAllies = fresh(before.allies, onAllies)
        const kinds = new Set(onFoes).size + new Set(onAllies).size
        const redundant = kinds - newFoes.length - newAllies.length
        if(redundant > 0) tally.add("roughRedundantStatus", redundant)
        return { foes: [...before.foes, ...newFoes], allies: [...before.allies, ...newAllies] }
    }

    public end(): void {}
}
