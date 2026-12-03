import { Add, ModifierKey } from "../../../base/Attribute"
import { BATTLE_ROUND, BATTLE_TURN, DISTANCE, FORCE, UNIT } from "../../../base/keywords"
import { visual } from "../../../base/Visual"
import type { PlugContext } from "../../../battle/Action"
import { DamageType } from "../../../battle/DamageType"
import * as Inflict from "../../../battle/mecanic/inflict"
import { INFLICTED } from "../../../battle/mecanic/inflict/keyword"
import * as Pushing from "../../../battle/mecanic/push"
import { VIOLENT_PUSH } from "../../../battle/mecanic/push/keyword"
import { PUSH_DAMAGE } from "../../../battle/mecanic/push/shove"
import { COLLIDED, BUMPED } from "../../../battle/mecanic/walk/signals"
import { CRACKED } from "../../../status/subs/Crack"

import { AbstractItem } from "../AbstractItem"

/** How much strength a billiard cue gives for each shock, at most. */
const CUE_MOST = 5

/** How many hearts more the shock of a violent push takes, with a ram's fist. */
const FIST_DAMAGE = 1

/** How far the horn of a ram shoves the unit it runs into, in meters. */
const HORN_SHOVE = 1

/** How many levels of crack the shock of a violent push gives, with a construction-site club. */
const CLUB_CRACK = 1

/**
 * A billiard cue: each collision of a move it causes, its own or of a unit it shoves, gives a point of
 * strength until its step is over.
 */
export class BilliardCue extends AbstractItem {


    constructor(){
        super("Queue de billard", visual("items/billiard_cue"), [
            "Chaque choc d'un déplacement que tu ", INFLICTED.as("provoques"), ", poussée violente ou non : +1 ", FORCE,
            " jusqu'à la fin de l'", BATTLE_TURN.as("étape"), " (", CUE_MOST, " au plus).",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        const key = new ModifierKey(this.name)
        const { strength } = unit.stats
        let points = 0
        const clear = (): void => {
            points = 0
            strength.remove(key)
        }
        hold(battle.observers.of(COLLIDED).add(({ unit: mover, struck }) => {
            if(points >= CUE_MOST || !(mover === unit || Inflict.isInflictedBy(battle, unit))) return
            points = Math.min(points + struck.length, CUE_MOST)
            strength.add(key, new Add(points))
        }))
        hold(unit.stepEnded.add(clear))
        hold(battle.roundEnded.add(clear))
        hold(clear)
    }
}

export const BILLIARD_CUE = new BilliardCue()

/** A ram's fist: the shocks of the violent pushes of its unit hurt the unit struck more. */
export class RamFist extends AbstractItem {


    constructor(){
        super("Poing de bélier", visual("items/ram_fist"), [
            "Tes ", VIOLENT_PUSH.as("poussées violentes"), " infligent ", FIST_DAMAGE, " ", DamageType.PHYSICAL,
            " de plus à l'", UNIT, " heurtée.",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        hold(battle.observers.of(Pushing.SHOCKED).add(({ struck }) => {
            if(!Inflict.isInflictedBy(battle, unit)) return
            struck.hearts.damage(FIST_DAMAGE, DamageType.PHYSICAL, unit)
        }))
    }
}

export const RAM_FIST = new RamFist()

/** A ram's horn: each unit a move of its unit runs into is shoved violently. */
export class RamHorn extends AbstractItem {


    constructor(){
        super("Corne de bélier", visual("items/ram_horn"), [
            "Chaque choc d'un de tes déplacements arrêtés par une ", UNIT, " la ", VIOLENT_PUSH.as("pousse violemment"),
            " de ", HORN_SHOVE, " ", DISTANCE, ". Choc : ", PUSH_DAMAGE, " ", DamageType.PHYSICAL, ".",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        hold(battle.observers.of(BUMPED).add(({ unit: mover, struck }) => {
            if(mover !== unit) return
            // EVERY WAY READ BEFORE THE FIRST PUSH MOVES ANYONE //
            const ways = struck.map(target => {
                return { target, direction: target.position.minus(unit.position).normalized }
            })
            for(const { target, direction } of ways){
                if(!target.alive || !direction) continue
                Pushing.shoveViolently({
                    battle, by: unit, target, direction, distance: HORN_SHOVE, damage: PUSH_DAMAGE,
                })
            }
        }))
    }
}

export const RAM_HORN = new RamHorn()

/** A construction-site club: the unit struck by a violent push of its unit is cracked. */
export class SiteClub extends AbstractItem {


    constructor(){
        super("Gourdin de chantier", visual("items/site_club"), [
            "Chaque choc d'une de tes ", VIOLENT_PUSH.as("poussées violentes"), " donne ", CLUB_CRACK, " niveau de ",
            CRACKED, " à l'", UNIT, " heurtée, pendant ce nombre de ", BATTLE_ROUND.as("rounds"), ".",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        hold(battle.observers.of(Pushing.SHOCKED).add(({ struck }) => {
            if(!Inflict.isInflictedBy(battle, unit)) return
            battle.applyStatus(struck, CRACKED, CLUB_CRACK)
        }))
    }
}

export const SITE_CLUB = new SiteClub()
