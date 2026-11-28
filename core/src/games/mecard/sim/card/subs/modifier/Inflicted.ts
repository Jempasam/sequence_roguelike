import { DISTANCE, UNIT } from "../../../base/keywords"
import type { Action, UnitContext } from "../../../battle/Action"
import * as Inflict from "../../../battle/mecanic/inflict"
import { INFLICTED } from "../../../battle/mecanic/inflict/keyword"
import { WALK } from "../../../battle/mecanic/walk/keyword"
import * as Walk from "../../../battle/mecanic/walk"
import { NOTE_COLOR } from "../../../battle/previewColors"
import * as Previews from "../../../battle/preview/Previews"
import type { Unit } from "../../../battle/Unit"
import type { StatusType } from "../../../status/Status"
import { Rarity } from "../../Rarity"

import { ModifierCard } from "../ModifierCard"

/** How far from a unit a status inflicted on it spreads, in meters. */
const SPREAD_RADIUS = 2

/** How far a charge goes on for each damage inflicted, in meters. */
const CHARGE_STRIDE = 1

/** What an action inflicted: the units hurt, the enemy ones only. */
function wounded(ctx: UnitContext, action: Action): Unit[] {
    const { battle, unit } = ctx
    const wounds = Inflict.collectFrom(ctx, action, battle.signals.damaged, ({ unit: hurt, amount }) => {
        return amount > 0 && hurt.team !== unit.team
    })
    return wounds.map(wound => wound.unit)
}

/** An action played once more when it inflicted no damage to an enemy unit. */
function persevering(action: Action): Action {
    return {
        use: ctx => {
            if(wounded(ctx, action).length > 0 || !ctx.unit.alive) return
            action.use(ctx)
        },
        preview: ctx => {
            const shown = action.preview(ctx)
            return Previews.still(shown.pose, ...shown.indicators, Previews.label(ctx.pose.position, "× 2 si rien", NOTE_COLOR))
        },
    }
}

export const PERSEVERANCE = new ModifierCard("Persévérance", [
    "Joue l'action ; si elle n'a ", INFLICTED.as("infligé"), " aucun dégât à une ", UNIT, " ennemie, la rejoue une fois.",
], Rarity.RARE, persevering)

/** A negative status put on a unit by an action, and by how many levels. */
interface Afflicted {
    readonly unit: Unit
    readonly type: StatusType
    readonly levels: number
}

/** What an action put on enemy units of negative statuses, levels by levels, each told as it comes. */
function afflicted(ctx: UnitContext, action: Action): Afflicted[] {
    const { battle, unit } = ctx
    const known = new Map<Unit, Map<StatusType, number>>()
    for(const other of battle.units){
        known.set(other, new Map([...other.statuses].map(([type, status]) => [type, status.level])))
    }
    return Inflict.collect<Afflicted>(ctx, action, resolve => {
        const told = (hurt: Unit, type: StatusType, level: number): void => {
            const before = known.get(hurt)?.get(type) ?? 0
            known.set(hurt, (known.get(hurt) ?? new Map()).set(type, level))
            if(type.polarity === "negative" && hurt.team !== unit.team && level > before){
                resolve({ unit: hurt, type, levels: level - before })
            }
        }
        const added = battle.signals.statusAdded.add(({ unit: hurt, type, level }) => told(hurt, type, level))
        const leveled = battle.signals.statusLeveled.add(({ unit: hurt, type, level }) => {
            told(hurt, type, level)
        })
        return { remove: () => { added.remove(); leveled.remove() } }
    })
}

/** An action followed by the negative statuses it inflicted, put as well on the units close to those hit. */
function spreading(action: Action): Action {
    return {
        use: ctx => {
            const { battle, unit } = ctx
            for(const { unit: hit, type, levels } of afflicted(ctx, action)){
                const close = battle.living.filter(other => {
                    const apart = other.position.distance(hit.position)
                    return other !== hit && other !== unit && apart <= SPREAD_RADIUS
                })
                for(const other of close) battle.applyStatus(other, type, levels)
            }
        },
        preview: ctx => {
            const shown = action.preview(ctx)
            return Previews.still(shown.pose, ...shown.indicators, Previews.label(ctx.pose.position, "propagation", NOTE_COLOR))
        },
    }
}

export const SPREADING = new ModifierCard("Propagation", [
    "Joue l'action ; les status négatifs qu'elle ", INFLICTED.as("inflige"), " à une ", UNIT, " ennemie sont aussi donnés, ",
    "avec les mêmes niveaux, aux ", UNIT.as("unités"), " à ", SPREAD_RADIUS, " ", DISTANCE, " d'elle.",
], Rarity.EPIC, spreading)

/** An action followed by a walk ahead of a stride for each damage inflicted to an enemy unit. */
function charging(action: Action): Action {
    return {
        use: ctx => {
            const hits = wounded(ctx, action).length
            if(hits === 0 || !ctx.unit.alive) return
            Walk.travel(ctx, ctx.unit.direction, hits * CHARGE_STRIDE)
        },
        preview: ctx => {
            const shown = action.preview(ctx)
            return Previews.still(shown.pose, ...shown.indicators, Previews.label(ctx.pose.position, "ruée", NOTE_COLOR))
        },
    }
}

export const DRUNKEN_CHARGE = new ModifierCard("Charge enivrée", [
    "Joue l'action, puis ", WALK.as("avance"), " de ", CHARGE_STRIDE, " ", DISTANCE, " dans ta direction pour chaque coup ",
    "qu'elle a ", INFLICTED.as("infligé"), " à une ", UNIT, " ennemie.",
], Rarity.RARE, charging)
