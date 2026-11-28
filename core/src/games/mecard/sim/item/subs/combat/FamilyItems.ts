import { Add, ModifierKey } from "../../../base/Attribute"
import { AGILITE, BATTLE_ROUND, BATTLE_TURN, CARTE, FORCE } from "../../../base/keywords"
import { visual } from "../../../base/Visual"
import type { PlugContext } from "../../../battle/Action"
import { DamageType } from "../../../battle/DamageType"
import * as Family from "../../../battle/mecanic/family"
import { WALK } from "../../../battle/mecanic/walk/keyword"
import type { Card } from "../../../card/Card"
import { LUCIDITY } from "../../../status/subs/Lucidity"
import { MOMENTUM } from "../../../status/subs/Momentum"

import { AbstractItem } from "../AbstractItem"

/** How akin two cards have to be for the second to follow the first by habit or by thread. */
const KINSHIP = 2

/** A brawler's gauntlet: reading a card of physical damage and strength gives strength for a step. */
export class BrawlerGauntlet extends AbstractItem {


    constructor(){
        super("Gantelet de bagarreur", visual("items/brawler_gauntlet"), [
            "Chaque ", CARTE, " ", ...Family.familyText(DamageType.PHYSICAL, FORCE), " que tu lis te donne +1 ", FORCE,
            " jusqu'à la fin de l'", BATTLE_TURN.as("étape"), ".",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        const key = new ModifierKey(this.name)
        const { strength } = unit.stats
        const clear = (): void => strength.remove(key)
        hold(unit.onActivate.add(({ cards }) => {
            const read = cards[cards.length - 1]
            if(read && Family.isOfFamily(read, DamageType.PHYSICAL, FORCE)) strength.add(key, new Add(1))
        }))
        hold(unit.stepEnded.add(clear))
        hold(battle.roundEnded.add(clear))
        hold(clear)
    }
}

export const BRAWLER_GAUNTLET = new BrawlerGauntlet()

/** A habit: reading a card akin to the one read before it sharpens the mind. */
export class Habit extends AbstractItem {


    constructor(){
        super("Habitude", visual("items/habit"), [
            "Quand tu lis une ", CARTE, " ", ...Family.kinText(KINSHIP), " avec la précédente : +1 niveau de ", LUCIDITY,
            ", pendant ce nombre de ", BATTLE_ROUND.as("rounds"), ".",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        let before: Card|null = null
        hold(unit.onActivate.add(({ cards }) => {
            const read = cards[cards.length - 1]
            if(!read) return
            if(before && Family.isKin(read, before, KINSHIP)) battle.applyStatus(unit, LUCIDITY, 1)
            before = read
        }))
        hold(battle.roundEnded.add(() => {
            before = null
        }))
    }
}

export const HABIT = new Habit()

/** A route notebook: drawing a card of the family of walks and agility gives momentum. */
export class RouteNotebook extends AbstractItem {


    constructor(){
        super("Carnet de route", visual("items/route_notebook"), [
            "Chaque ", CARTE, " ", ...Family.familyText(WALK, AGILITE), " que tu pioches te donne +1 niveau d'", MOMENTUM, ".",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        hold(battle.signals.drawn.add(({ unit: drawer, card }) => {
            if(drawer !== unit || !Family.isOfFamily(card, WALK, AGILITE)) return
            battle.applyStatus(unit, MOMENTUM, 1)
        }))
    }
}

export const ROUTE_NOTEBOOK = new RouteNotebook()

/** A thread of Ariadne: drawing a card akin to the one drawn before draws another, and sharpens the mind. */
export class AriadneThread extends AbstractItem {


    constructor(){
        super("Fil d'Ariane", visual("items/ariadne_thread"), [
            "Quand tu pioches une ", CARTE, " ", ...Family.kinText(KINSHIP), " avec la précédente : pioche une ", CARTE,
            " de plus et +1 niveau de ", LUCIDITY, ".",
        ])
    }


    public init({ battle, unit, hold }: PlugContext): void {
        let before: Card|null = null
        let drawing = false
        hold(battle.signals.drawn.add(({ unit: drawer, card }) => {
            if(drawer !== unit || drawing) return
            const akin = before !== null && Family.isKin(card, before, KINSHIP)
            before = card
            if(!akin) return
            drawing = true
            try {
                battle.applyStatus(unit, LUCIDITY, 1)
                battle.drawCards(unit, 1)
            } finally {
                drawing = false
            }
        }))
        hold(battle.roundEnded.add(() => {
            before = null
        }))
    }
}

export const ARIADNE_THREAD = new AriadneThread()
