import { Forced } from "../../../base/Attribute"
import type { ModifierKey } from "../../../base/Attribute"
import type { Observer } from "../../../base/Observable"
import type { UnitContext } from "../../Action"
import { SCENERY_TEAM } from "../../Team"
import type { Unit, UnitStats } from "../../Unit"
import { RELOCATED } from "../relocation/signals"

import { CONCEALED, LOST_SIGHT, REVEALED, SPOTTED } from "./signals"

/** The stats a change of may bring a unit into sight, or take it out. */
export const SIGHT_STATS: ReadonlySet<keyof UnitStats> = new Set<keyof UnitStats>([
    "sightRange", "sightAngle", "concealed", "opaque", "tangible", "size",
])

/**
 * Hide a unit from the other teams under a key, so several causes hide it each on its own.
 *
 * @returns What takes the cause of this key back, once only: the unit is revealed when no other is left.
 */
export function conceal({ battle, unit }: UnitContext, key: ModifierKey): () => void {
    const { concealed } = unit.stats
    const wasHidden = unit.concealed
    concealed.add(key, new Forced(true))
    if(!wasHidden) battle.observers.of(CONCEALED).notify({ unit })
    return () => {
        if(!concealed.has(key)) return
        concealed.remove(key)
        if(!unit.concealed) battle.observers.of(REVEALED).notify({ unit })
    }
}

/**
 * Watch what the team of a unit sees of the others: from now on, a unit coming into its sight is told on it
 * as {@link SPOTTED}, one leaving it as {@link LOST_SIGHT}, a unit gone from the battle as neither. The sight
 * is read again after each move, coming, death and change of a stat of sight, so only a battle where someone
 * watches pays for it.
 *
 * @returns What stops watching.
 */
export function watchSight({ battle, unit }: UnitContext): () => void {
    const others = (): Unit[] => {
        return battle.living.filter(other => other.team !== unit.team && other.team.name !== SCENERY_TEAM)
    }
    let seen = new Set(battle.seenBy(unit.team, others()))
    const read = (): void => {
        const before = seen
        const now = battle.seenBy(unit.team, others())
        seen = new Set(now)
        for(const other of before){
            if(seen.has(other) || !other.alive || !battle.units.includes(other)) continue
            unit.observers.of(LOST_SIGHT).notify({ viewer: unit, unit: other })
        }
        for(const other of now){
            if(!before.has(other)) unit.observers.of(SPOTTED).notify({ viewer: unit, unit: other })
        }
    }
    const readFor = ({ stat }: { readonly stat: keyof UnitStats }): void => {
        if(SIGHT_STATS.has(stat)) read()
    }
    const observers: Observer[] = [
        battle.observers.of(RELOCATED).add(read),
        battle.signals.spawned.add(read),
        battle.signals.died.add(read),
        battle.signals.vanished.add(read),
        battle.signals.modifierAdded.add(readFor),
        battle.signals.modifierRemoved.add(readFor),
    ]
    return () => {
        for(const observer of observers) observer.remove()
    }
}
