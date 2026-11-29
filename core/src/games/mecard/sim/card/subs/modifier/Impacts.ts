import { DISTANCE, UNIT } from "../../../base/keywords"
import type { Vector2 } from "../../../base/Vector2"
import type { Action, UnitContext } from "../../../battle/Action"
import { DamageType } from "../../../battle/DamageType"
import type { Unit } from "../../../battle/Unit"
import { Rarity } from "../../Rarity"

import { ModifierCard } from "../ModifierCard"
import { VIOLENT_PUSH } from "../../../battle/mecanic/push/keyword"
import { PUSH_DAMAGE } from "../../../battle/mecanic/push/shove"
import { SHOVED } from "../../../battle/mecanic/push/signals"
import type { GlideSignal } from "../../../battle/mecanic/relocation/signals"
import { WALKED } from "../../../battle/mecanic/walk/signals"
import * as Pushing from "../../../battle/mecanic/push"
import * as Walk from "../../../battle/mecanic/walk"
import * as Areas from "../../../battle/area/Areas"
import { INFLICTED } from "../../../battle/mecanic/inflict/keyword"
import * as Inflict from "../../../battle/mecanic/inflict"
import { NOTE_COLOR } from "../../../battle/previewColors"
import * as Previews from "../../../battle/preview/Previews"

/** How far a unit a move ends against is shoved by a skid, in meters. */
const SKID_SHOVE = 1

/** How far a unit hurt by an angry blow is shoved, in meters. */
const ANGRY_SHOVE = 1

/** How far a unit stopped by another pushes it, in meters. */
const COLLISION_SHOVE = 2

/** How far from a unit, in meters beyond the two bodies, another still counts as touched by its move. */
const CONTACT_SLACK = 0.15

/** How far beyond the end of a move what stopped it is looked for, in meters: enough for a hit off center. */
const LOOK_AHEAD = 1

/** How far from the way of a move the units are drawn along, in meters. */
const DRAFT_REACH = 1

/** How far the units drawn along are pushed, in meters. */
const DRAFT_SHOVE = 1.5

/** The way of a move: where it went, as a direction, none when it did not go. */
function wayOf(move: GlideSignal): Vector2|null {
    return move.to.position.minus(move.from.position).normalized
}

/**
 * Watch the walks and the shoves of a unit while an action plays: each is told to a watcher. What is watched is
 * put back whatever happens, the preview too.
 */
export function whileMoving(action: Action, watch: (ctx: UnitContext, move: GlideSignal) => void): Action {
    const watching = <T>(ctx: UnitContext, play: () => T): T => {
        const watchers = [WALKED, SHOVED].map(key => ctx.battle.observers.of(key).add(move => {
            if(move.unit === ctx.unit) watch(ctx, move)
        }))
        try {
            return play()
        } finally {
            for(const watcher of watchers) watcher.remove()
        }
    }
    return {
        use: ctx => watching(ctx, () => action.use(ctx)),
        preview: ctx => action.preview(ctx),
    }
}

/** A unit a move ended against, and where the unit that moved touches it. */
interface Hit {
    readonly struck: Unit
    readonly contact: Vector2
}

/**
 * What a move ended against, none when it ended in the open: the units that would stop it going on, in touch
 * with it where it ended.
 */
function stoppedBy(unit: Unit, move: GlideSignal, way: Vector2): Hit[] {
    const { to: contact, struck } = Walk.spot(unit.battle, unit, move.to.position, way, LOOK_AHEAD)
    const touched = struck.filter(each => unit.hitbox.gap(move.to, each.hitbox, each) <= CONTACT_SLACK)
    return touched.map(each => ({ struck: each, contact }))
}

export const COLLISION = new ModifierCard("Collision", [
    "Joue l'action. Un déplacement arrêté ", VIOLENT_PUSH.as("pousse violemment"), " chaque ", UNIT, " percutée de ",
    COLLISION_SHOVE, " ", DISTANCE, ", dans l'axe du choc. Choc : ", PUSH_DAMAGE, " ", DamageType.PHYSICAL, ".",
], Rarity.RARE, action => whileMoving(action, (ctx, move) => {
    const way = wayOf(move)
    if(!way) return
    // EVERY WAY READ BEFORE THE FIRST PUSH MOVES ANYONE //
    const knocked = stoppedBy(ctx.unit, move, way).map(({ struck, contact }) => {
        return { target: struck, direction: Pushing.knockedWay(struck, contact, way) }
    })
    for(const push of knocked){
        Pushing.shoveViolently({
            battle: ctx.battle, by: ctx.unit, ...push, distance: COLLISION_SHOVE, damage: PUSH_DAMAGE,
        })
    }
}))

export const DRAFT = new ModifierCard("Appel d'air", [
    "Joue l'action. Chaque ", UNIT, " à ", DRAFT_REACH, " ", DISTANCE, " du trajet d'un déplacement est poussée de ",
    DRAFT_SHOVE, " ", DISTANCE, " dans son sens. Aucun dégât.",
], Rarity.RARE, action => whileMoving(action, (ctx, move) => {
    const way = wayOf(move)
    if(!way) return
    const drawn = ctx.battle.fetch(Areas.line(move.from.position, move.to.position, DRAFT_REACH * 2), ctx.unit)
    for(const target of drawn){
        Pushing.shove({ battle: ctx.battle, by: ctx.unit, target, direction: way, distance: DRAFT_SHOVE })
    }
}))

export const SKID = new ModifierCard("Dérapage", [
    "Joue l'action. Un déplacement qui finit au contact ", VIOLENT_PUSH.as("pousse violemment"), " chaque ", UNIT, " touchée de ",
    SKID_SHOVE, " ", DISTANCE, ", dans le sens du déplacement. Choc : ", PUSH_DAMAGE, " ", DamageType.PHYSICAL, ".",
], Rarity.RARE, action => whileMoving(action, (ctx, move) => {
    const way = wayOf(move)
    if(!way) return
    for(const { struck } of stoppedBy(ctx.unit, move, way)){
        Pushing.shoveViolently({
            battle: ctx.battle, by: ctx.unit, target: struck, direction: way, distance: SKID_SHOVE,
            damage: PUSH_DAMAGE,
        })
    }
}))

/** An action followed by a violent push of each enemy unit it hurt, away from the unit that played it. */
function angry(action: Action): Action {
    return {
        use: ctx => {
            const { battle, unit } = ctx
            const wounds = Inflict.collectFrom(ctx, action, battle.signals.damaged, ({ unit: hurt, amount }) => {
                return amount > 0 && hurt.team !== unit.team
            })
            for(const target of new Set(wounds.map(wound => wound.unit))){
                const away = target.position.minus(unit.position).normalized
                if(!target.alive || !away) continue
                Pushing.shoveViolently({
                    battle, by: unit, target, direction: away, distance: ANGRY_SHOVE, damage: PUSH_DAMAGE,
                })
            }
        },
        preview: ctx => {
            const shown = action.preview(ctx)
            return Previews.still(shown.pose, ...shown.indicators, Previews.label(ctx.pose.position, "poussées", NOTE_COLOR))
        },
    }
}

export const ANGRY_BLOW = new ModifierCard("Coup énervé", [
    "Joue l'action, puis ", VIOLENT_PUSH.as("pousse violemment"), " de ", ANGRY_SHOVE, " ", DISTANCE, ", loin de toi, chaque ",
    UNIT, " ennemie à qui elle ", INFLICTED.as("a infligé"), " des dégâts. Choc : ", PUSH_DAMAGE, " ", DamageType.PHYSICAL, ".",
], Rarity.RARE, angry)
