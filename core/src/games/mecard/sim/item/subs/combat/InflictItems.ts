import { BATTLE_ROUND, UNIT } from "../../../base/keywords"
import { visual } from "../../../base/Visual"
import type { PlugContext } from "../../../battle/Action"
import * as Inflict from "../../../battle/mecanic/inflict"
import { INFLICTED } from "../../../battle/mecanic/inflict/keyword"
import type { Unit } from "../../../battle/Unit"
import type { StatusType } from "../../../status/Status"
import { POISONED } from "../../../status/subs/Poison"
import { DRESSED } from "../../../status/subs/Dressing"
import { BAD_PILLS } from "../status/Pillbox"

import { AbstractItem } from "../AbstractItem"

/** How many levels of a negative status, put at once, make an evil eye add another. */
const EYE_LEVELS = 2

/** How many levels of poison a poisoned dagger gives. */
const DAGGER_POISON = 1

/** A vampire's tooth: the damage its unit inflicts to enemy units is kept as dressings, which heal. */
export class VampireTooth extends AbstractItem {


    constructor(){
        super("Dent de vampire", visual("items/vampire_tooth"), [
            "Chaque dégât que tu ", INFLICTED.as("infliges"), " à une ", UNIT, " ennemie te donne 1 niveau de ", DRESSED, ".",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        hold(battle.signals.damaged.add(({ unit: hurt, amount }) => {
            if(amount <= 0 || hurt.team === unit.team || !Inflict.isInflictedBy(battle, unit)) return
            battle.applyStatus(unit, DRESSED, amount)
        }))
    }
}

export const VAMPIRE_TOOTH = new VampireTooth()

/** An evil eye: a big dose of a bad status put by its unit comes with a level of another one. */
export class EvilEye extends AbstractItem {


    constructor(){
        super("Mauvais œil", visual("items/evil_eye"), [
            "Quand tu ", INFLICTED.as("infliges"), " d'un coup au moins ", EYE_LEVELS, " niveaux d'un status négatif à une ",
            UNIT, " ennemie, elle gagne en plus 1 niveau d'un autre status négatif tiré au hasard.",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        let adding = false
        const seen = new Map<Unit, Map<StatusType, number>>()
        const levelsOf = (held: Unit): Map<StatusType, number> => {
            const known = seen.get(held) ?? new Map<StatusType, number>()
            seen.set(held, known)
            return known
        }
        for(const other of battle.units){
            for(const [type, status] of other.statuses) levelsOf(other).set(type, status.level)
        }
        const told = (held: Unit, type: StatusType, level: number): void => {
            const before = levelsOf(held).get(type) ?? 0
            levelsOf(held).set(type, level)
            if(adding || level - before < EYE_LEVELS || type.polarity !== "negative") return
            if(held.team === unit.team || !Inflict.isInflictedBy(battle, unit)) return
            const others = BAD_PILLS.filter(other => other !== type)
            const other = battle.rng.pick(others)
            if(!other) return
            adding = true
            try {
                battle.applyStatus(held, other, 1)
            } finally {
                adding = false
            }
        }
        hold(battle.signals.statusAdded.add(({ unit: held, type, level }) => told(held, type, level)))
        hold(battle.signals.statusLeveled.add(({ unit: held, type, level }) => told(held, type, level)))
        hold(battle.signals.statusRemoved.add(({ unit: held, type }) => levelsOf(held).delete(type)))
    }
}

export const EVIL_EYE = new EvilEye()

/** A poisoned dagger: the first damage its unit inflicts to a unit in a round poisons it. */
export class PoisonedDagger extends AbstractItem {


    constructor(){
        super("Dague empoisonnée", visual("items/poison_dagger"), [
            "Le premier dégât que tu ", INFLICTED.as("infliges"), " à une ", UNIT, " chaque ", BATTLE_ROUND,
            " lui donne ", DAGGER_POISON, " niveau de ", POISONED, ".",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        const poisoned = new Set<Unit>()
        hold(battle.signals.damaged.add(({ unit: hurt, amount }) => {
            if(amount <= 0 || hurt.team === unit.team || poisoned.has(hurt)) return
            if(!Inflict.isInflictedBy(battle, unit)) return
            poisoned.add(hurt)
            battle.applyStatus(hurt, POISONED, DAGGER_POISON)
        }))
        hold(battle.roundEnded.add(() => poisoned.clear()))
    }
}

export const POISON_DAGGER = new PoisonedDagger()
