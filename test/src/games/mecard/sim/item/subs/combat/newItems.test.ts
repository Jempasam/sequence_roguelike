import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import type { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { DamageType } from "@game/core-src/games/mecard/sim/battle/DamageType"
import * as Inflict from "@game/core-src/games/mecard/sim/battle/mecanic/inflict"
import * as Pushing from "@game/core-src/games/mecard/sim/battle/mecanic/push"
import * as Walk from "@game/core-src/games/mecard/sim/battle/mecanic/walk"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"
import type { Item } from "@game/core-src/games/mecard/sim/item/Item"
import {
    ARIADNE_THREAD, BILLIARD_CUE, BRAWLER_GAUNTLET, EVIL_EYE, HABIT, POISON_DAGGER, RAM_FIST, RAM_HORN,
    ROUTE_NOTEBOOK, SITE_CLUB, VAMPIRE_TOOTH,
} from "@game/core-src/games/mecard/sim/item/subs"
import { CRACKED } from "@game/core-src/games/mecard/sim/status/subs/Crack"
import { LUCIDITY } from "@game/core-src/games/mecard/sim/status/subs/Lucidity"
import { MOMENTUM } from "@game/core-src/games/mecard/sim/status/subs/Momentum"
import { POISONED } from "@game/core-src/games/mecard/sim/status/subs/Poison"
import { BLEEDING } from "@game/core-src/games/mecard/sim/status/subs/Wounds"

import { battle, HEROES, MONSTERS, unit } from "../../../fixtures"

// --- Fixtures ---

/** A hero at a cell, facing up, carrying an item, in a battle whose round has started. */
function carrier(on: Battle, x: number, y: number, item: Item): Unit {
    const hero = on.add({
        name: `c${on.units.length}`, team: HEROES, controller: "player", position: new Vector2(x, y),
        direction: Vector2.UP, hearts: Heart.many(RED_HEART, 4), decks: [[]], items: [item],
    })
    return hero
}

/** An enemy with many hearts at a cell. */
function foe(on: Battle, x: number, y: number): Unit {
    return unit(on, x, y, { team: MONSTERS, hearts: Heart.many(RED_HEART, 30) })
}

/** Play something as an action of a unit. */
function acting(on: Battle, hero: Unit, play: () => void): void {
    Inflict.act({ battle: on, unit: hero }, play)
}

// --- Tests ---

describe("the vampire tooth", () => {
    test("three damage inflicted to an enemy → a dressing's worth, a heart healed", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, VAMPIRE_TOOTH)
        const enemy = foe(on, 1, 1)
        on.startRound()
        hero.hearts.damage(1, DamageType.PHYSICAL, null)
        const before = hero.life
        acting(on, hero, () => enemy.hearts.damage(3, DamageType.PHYSICAL, hero))
        expect(hero.life).toBe(before + 1)
    })

    test("damage inflicted by nobody → no dressing", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, VAMPIRE_TOOTH)
        const enemy = foe(on, 1, 1)
        on.startRound()
        hero.hearts.damage(1, DamageType.PHYSICAL, null)
        const before = hero.life
        enemy.hearts.damage(3, DamageType.PHYSICAL, null)
        expect(hero.life).toBe(before)
    })
})

describe("the poisoned dagger", () => {
    test("two damage to the same enemy in a round → one level of poison", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, POISON_DAGGER)
        const enemy = foe(on, 1, 1)
        on.startRound()
        acting(on, hero, () => {
            enemy.hearts.damage(1, DamageType.PHYSICAL, hero)
            enemy.hearts.damage(1, DamageType.PHYSICAL, hero)
        })
        expect(enemy.statuses.get(POISONED)?.level).toBe(1)
    })
})

describe("the evil eye", () => {
    test("two levels of a bad status inflicted at once → another bad status on the enemy", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, EVIL_EYE)
        const enemy = foe(on, 1, 1)
        on.startRound()
        acting(on, hero, () => on.applyStatus(enemy, BLEEDING, 2))
        expect(enemy.statuses.size).toBe(2)
    })

    test("one level of a bad status → nothing more", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, EVIL_EYE)
        const enemy = foe(on, 1, 1)
        on.startRound()
        acting(on, hero, () => on.applyStatus(enemy, BLEEDING, 1))
        expect(enemy.statuses.size).toBe(1)
    })
})

describe("the ram's fist", () => {
    test("a violent push into a unit → the unit struck takes the shock and a heart more", () => {
        const on = battle()
        const hero = carrier(on, 0.5, 0.5, RAM_FIST)
        const shoved = foe(on, 3, 4)
        const struck = foe(on, 3, 3)
        on.startRound()
        const before = struck.life
        acting(on, hero, () => Pushing.shoveViolently({
            battle: on, by: hero, target: shoved, direction: Vector2.UP, distance: 2, damage: 1,
        }))
        expect(before - struck.life).toBe(2)
    })
})

describe("the construction-site club", () => {
    test("a violent push into a unit → the unit struck is cracked", () => {
        const on = battle()
        const hero = carrier(on, 0.5, 0.5, SITE_CLUB)
        const shoved = foe(on, 3, 4)
        const struck = foe(on, 3, 3)
        on.startRound()
        acting(on, hero, () => Pushing.shoveViolently({
            battle: on, by: hero, target: shoved, direction: Vector2.UP, distance: 2, damage: 1,
        }))
        expect(struck.statuses.get(CRACKED)?.level).toBe(1)
    })
})

describe("the ram's horn", () => {
    test("a walk stopped by a unit → the unit is shoved violently", () => {
        const on = battle()
        const hero = carrier(on, 3, 5, RAM_HORN)
        const enemy = foe(on, 3, 3.6)
        on.startRound()
        acting(on, hero, () => Walk.move(on, hero, Vector2.UP, 2))
        expect(enemy.position.y).toBeLessThan(3)
    })
})

describe("the billiard cue", () => {
    test("a walk stopped by a unit → one strength more until the step is over", () => {
        const on = battle()
        const hero = carrier(on, 3, 5, BILLIARD_CUE)
        foe(on, 3, 3.6)
        on.startRound()
        const before = hero.stats.strength.value
        acting(on, hero, () => Walk.move(on, hero, Vector2.UP, 2))
        expect(hero.stats.strength.value).toBe(before + 1)
        hero.stepEnded.notify(hero)
        expect(hero.stats.strength.value).toBe(before)
    })
})

describe("the brawler's gauntlet", () => {
    test("a card of physical damage and strength read → one strength more until the step is over", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, BRAWLER_GAUNTLET)
        foe(on, 1, 1)
        on.startRound()
        const before = hero.stats.strength.value
        hero.onActivate.notify({ unit: hero, first: 0, last: 0, cards: [SLASH] })
        expect(hero.stats.strength.value).toBe(before + 1)
        hero.stepEnded.notify(hero)
        expect(hero.stats.strength.value).toBe(before)
    })
})

describe("the habit", () => {
    test("two akin cards read in a row → a level of lucidity", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, HABIT)
        foe(on, 1, 1)
        on.startRound()
        hero.onActivate.notify({ unit: hero, first: 0, last: 0, cards: [SLASH] })
        expect(hero.statuses.has(LUCIDITY)).toBe(false)
        hero.onActivate.notify({ unit: hero, first: 1, last: 1, cards: [SLASH] })
        expect(hero.statuses.get(LUCIDITY)?.level).toBe(1)
    })
})

describe("the route notebook", () => {
    test("a card of walks drawn → a level of momentum", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, ROUTE_NOTEBOOK)
        foe(on, 1, 1)
        on.startRound()
        on.signals.drawn.notify({ unit: hero, card: STEP, deck: 0 })
        expect(hero.statuses.get(MOMENTUM)?.level).toBe(1)
    })

    test("a card of attack drawn → nothing", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, ROUTE_NOTEBOOK)
        foe(on, 1, 1)
        on.startRound()
        on.signals.drawn.notify({ unit: hero, card: SLASH, deck: 0 })
        expect(hero.statuses.has(MOMENTUM)).toBe(false)
    })
})

describe("the thread of Ariadne", () => {
    test("two akin cards drawn in a row → a level of lucidity", () => {
        const on = battle()
        const hero = carrier(on, 3, 6, ARIADNE_THREAD)
        foe(on, 1, 1)
        on.startRound()
        on.signals.drawn.notify({ unit: hero, card: SLASH, deck: 0 })
        expect(hero.statuses.has(LUCIDITY)).toBe(false)
        on.signals.drawn.notify({ unit: hero, card: SLASH, deck: 0 })
        expect(hero.statuses.get(LUCIDITY)?.level).toBe(1)
    })
})
