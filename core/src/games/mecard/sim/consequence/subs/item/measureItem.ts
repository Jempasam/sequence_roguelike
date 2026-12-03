import { Vector2 } from "../../../base/Vector2"
import type { Unit, UnitStats } from "../../../battle/Unit"
import { Heart } from "../../../heart/Heart"
import { RED_HEART } from "../../../heart/subs/RedHeartKind"
import type { Item } from "../../../item/Item"

import { offsetOf } from "../../CardSheet"
import type { ReachStats } from "../../CardSheet"
import { LAB } from "../../Lab"
import { measureReactions } from "../../measureReactions"
import type { Observed } from "../../Observation"
import type { Scenario } from "../../Scenario"
import { IdleSubject } from "../idle/IdleSubject"

import type { ItemSheet, RoundEffect } from "./ItemSheet"
import { ItemSubject } from "./ItemSubject"

/** The side of the arena of the trials, the holder at its middle. */
const SIZE = 21
const CENTER = new Vector2(10, 10)

/** How far ahead of the holder the foe of a round stands: close enough for what acts around. */
const CLOSE = 1.2

/** The full and empty hearts of each unit, so both damage and healing show. */
const HEARTS = 10

function hearts(): Heart[] {
    const empty = Array.from({ length: HEARTS }, () => new Heart(RED_HEART, true))
    return [...Heart.many(RED_HEART, HEARTS), ...empty]
}

function scenarioOf(stats: ReachStats): Scenario {
    return {
        arena: SIZE,
        holder: {
            name: "sonde", team: "Sonde", position: CENTER, direction: Vector2.UP, hearts: hearts(),
            bases: stats,
        },
        others: [{
            name: "mannequin", team: "Mannequins", position: CENTER.plus(Vector2.UP.times(CLOSE)),
            direction: Vector2.DOWN, hearts: hearts(),
        }],
    }
}

function effectOf({ before, after }: Observed, facing: Vector2): RoundEffect {
    return {
        lost: before.life - after.life,
        move: offsetOf(after.position.minus(before.position), facing),
        turned: after.direction.distance(before.direction) > 0.01,
        statuses: after.statuses,
    }
}

const NOTHING: RoundEffect = { lost: 0, move: { across: 0, ahead: 0 }, turned: false, statuses: [] }

/** The stats a unit has other than another one. */
function changedStats(unit: Unit, bare: Unit): ItemSheet["stats"] {
    const names = Object.keys(unit.stats) as (keyof UnitStats)[]
    return Object.fromEntries(names.flatMap(name => {
        const { value } = unit.stats[name]
        return value === bare.stats[name].value ? [] : [[name, value]]
    }))
}

/**
 * What carrying an item does: what its holder answers, the stats it changes, and what a round where nobody
 * acts does by itself.
 *
 * @param stats - Those of the holder that change how far it moves and reaches, none for a unit with nothing.
 */
export function measureItem(item: Item, stats: ReachStats = {}): ItemSheet {
    const subject = new ItemSubject(item)
    const found = LAB.run(scenarioOf(stats), subject)
    const bare = LAB.run(scenarioOf(stats), new IdleSubject())
    const reactions = measureReactions(subject, stats)
    if(!found || !bare){
        return { item, reactions, stats: {}, round: { holder: NOTHING, foe: NOTHING, cards: 0 } }
    }
    const { holder, others: [foe], facts } = found
    const cards = facts.filter(fact => fact.type === "cardReceived" && fact.unit === holder.unit)
    return {
        item,
        reactions,
        stats: changedStats(holder.unit, bare.holder.unit),
        round: {
            holder: effectOf(holder, holder.before.direction),
            foe: effectOf(foe, holder.before.direction),
            cards: cards.length,
        },
    }
}
