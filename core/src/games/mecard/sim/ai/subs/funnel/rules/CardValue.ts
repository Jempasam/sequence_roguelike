import type { CardSheet, PlaceEffect, SheetStatus } from "../../../../consequence/CardSheet"
import type { StatusType } from "../../../../status/Status"

import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"

import { statusWorth } from "./statusWorth"

/** The greatest value any of some effects has, 0 when there are none. */
export function most(effects: readonly PlaceEffect[], value: (effect: PlaceEffect) => number): number {
    return effects.reduce((found, effect) => Math.max(found, value(effect)), 0)
}

/** Each kind of status once, at its highest level. */
function highest(statuses: readonly SheetStatus[]): SheetStatus[] {
    const levels = new Map<StatusType, number>()
    for(const { type, level } of statuses) levels.set(type, Math.max(level, levels.get(type) ?? 0))
    return [...levels].map(([type, level]) => ({ type, level }))
}

/** What a sheet is worth, signal by signal. */
interface Value {
    readonly damage: number
    readonly heal: number
    readonly shield: number
    readonly summon: number
    readonly status: number
    readonly move: number
}

/** The value of each sheet read: it hangs on nothing else, so it is found once. */
const VALUES = new WeakMap<CardSheet, Value>()

function valueOf(sheet: CardSheet): Value {
    let value = VALUES.get(sheet)
    if(!value){
        const { self, foe, ally } = sheet
        const onAllies = highest([...self.statuses, ...ally.flatMap(effect => effect.statuses)])
        const onFoes = highest(foe.flatMap(effect => effect.statuses))
        value = {
            damage: most(foe, effect => effect.damage),
            heal: self.heal + most(ally, effect => effect.heal),
            shield: self.shield + most(ally, effect => effect.shield),
            summon: self.summoned,
            status: statusWorth(onAllies, "ally") + statusWorth(onFoes, "foe"),
            move: Math.max(Math.sqrt(self.move.across ** 2 + self.move.ahead ** 2), sheet.stride),
        }
        VALUES.set(sheet, value)
    }
    return value
}

/** What a block can do at best, wherever the others stand: its damage, its care, its statuses, its move. */
export class CardValue implements Rule<null> {

    public start(): null {
        return null
    }

    public read(_: null, { sheet }: Block, __: unknown, ___: unknown, tally: Tally): null {
        const value = valueOf(sheet)
        tally.add("damage", value.damage)
        tally.add("heal", value.heal)
        tally.add("shield", value.shield)
        tally.add("summon", value.summon)
        tally.add("status", value.status)
        tally.add("move", value.move)
        return null
    }

    public end(): void {}
}
