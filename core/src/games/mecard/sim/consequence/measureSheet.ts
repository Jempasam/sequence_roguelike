import { Vector2 } from "../base/Vector2"
import type { Pillar } from "../battle/Arena"
import type { DamageType } from "../battle/DamageType"
import { UNIT_RADIUS } from "../battle/Unit"
import { Heart } from "../heart/Heart"
import { RED_HEART } from "../heart/subs/RedHeartKind"
import { SHIELD_HEART } from "../heart/subs/ShieldHeartKind"
import type { Fact } from "../record/Fact"
import type { StatusType } from "../status/Status"

import { EMPTY_SHEET, FAR_AHEAD, offsetOf, PLACES, vectorOf } from "./CardSheet"
import type { CardSheet, Offset, PlaceEffect, ReachStats, SheetStatus, Side } from "./CardSheet"
import { LAB } from "./Lab"
import { measureReactions } from "./measureReactions"
import type { Observation, Observed } from "./Observation"
import type { Body } from "./Scenario"
import type { Subject } from "./Subject"

/**
 * While the furthest place ahead is touched, the next one is tried, this much further, up to the limit: a
 * long shot, or a reach grown by the stats, is followed as far as it goes.
 */
const FAR_STEP = 2
const FAR_LIMIT = 21

/** The side of the arena of the trials, the unit at its middle. */
const SIZE = 49
const CENTER = new Vector2(24, 24)

/** Where the foe that keeps the battle going stands, out of the reach of the places. */
const ANCHOR = new Vector2(2, 46)

/** The full and empty hearts of the unit and of a target, so both damage and healing show. */
const UNIT_HEARTS = 6
const TARGET_HEARTS = 10

/** The teams of a trial: the one of the unit, and the one against it. */
const OWN_TEAM = "Sonde"
const FOE_TEAM = "Mannequins"

/** What is measured, and what the unit playing it is measured with. */
interface Measured {
    readonly subject: Subject
    readonly stats: ReachStats
    readonly chainSize: number
}

/** What one unit went through in a trial. */
interface Change {
    readonly move: Vector2
    readonly facing: Vector2
    readonly damage: number
    readonly nature: DamageType|null
    readonly heal: number
    readonly shield: number
    readonly statuses: readonly SheetStatus[]
}

interface Trial {
    readonly self: Change
    readonly target: Change|null
    readonly summoned: number

    /** Was the unit given something it may answer a stimulus with? */
    readonly armed: boolean
}

/** The facts telling a unit was given something that lasts. */
const ARMING: ReadonlySet<Fact["type"]> = new Set([
    "statusSet", "heartsGained", "processStarted", "modifierAdded",
])

/** The radius of the pillar a target is moved into, and the room left between them, in meters. */
const PILLAR_RADIUS = 0.5
const PILLAR_GAP = 0.05

function hearts(count: number): Heart[] {
    const empty = Array.from({ length: count }, () => new Heart(RED_HEART, true))
    return [...Heart.many(RED_HEART, count), ...empty]
}

/** What the round did to a unit, its statuses at the highest level each reached. */
function changeOf({ unit, before, after }: Observed, { facts }: Observation): Change {
    const statuses = new Map<StatusType, number>()
    let nature: DamageType|null = null
    for(const fact of facts){
        if(fact.unit !== unit) continue
        if(fact.type === "damaged") nature ??= fact.nature
        if(fact.type !== "statusSet") continue
        statuses.set(fact.status, Math.max(fact.level, statuses.get(fact.status) ?? 0))
    }
    const shields = (after.hearts.get(SHIELD_HEART) ?? 0) - (before.hearts.get(SHIELD_HEART) ?? 0)
    const shield = Math.max(0, shields)
    const gained = after.life - before.life - shield
    return {
        move: after.position.minus(before.position), facing: after.direction,
        damage: Math.max(0, -gained), nature, heal: Math.max(0, gained), shield,
        statuses: [...statuses].map(([type, level]) => ({ type, level })),
    }
}

/** One round of a small battle: the unit plays, a target maybe standing at a place; none when it fails. */
function trial(
    { subject, stats, chainSize }: Measured, facing: Vector2, target: { side: Side, place: Offset }|null,
    pillar: Pillar|null = null,
): Trial|null {
    const anchor: Body = {
        name: "ancre", team: FOE_TEAM, position: ANCHOR, direction: Vector2.UP, hearts: hearts(TARGET_HEARTS),
    }
    const dummy: Body|null = target && {
        name: "mannequin", team: target.side === "ally" ? OWN_TEAM : FOE_TEAM,
        position: CENTER.plus(vectorOf(target.place, facing)), direction: facing.opposite,
        hearts: hearts(TARGET_HEARTS),
    }
    const found = LAB.run({
        arena: SIZE,
        holder: {
            name: "sonde", team: OWN_TEAM, position: CENTER, direction: facing, hearts: hearts(UNIT_HEARTS),
            bases: { ...stats, chainSize },
        },
        others: dummy ? [anchor, dummy] : [anchor],
        pillars: pillar ? [pillar] : [],
    }, subject)
    if(!found) return null
    const { holder, others, bodies, facts } = found
    const summoned = Math.max(0, bodies.after - bodies.started)
    const given = facts.some(fact => fact.unit === holder.unit && ARMING.has(fact.type))
    return {
        self: changeOf(holder, found),
        target: dummy ? changeOf(others[1], found) : null,
        summoned,
        armed: given || summoned > 0,
    }
}

/**
 * The life a target loses more when a pillar stands right in the way of the move a block gives it, 0 for a
 * pillar that would overlap the unit.
 */
function slamOf(measured: Measured, side: Side, place: Offset, { move, damage }: Change): number {
    const way = move.normalized
    if(!way) return 0
    const start = CENTER.plus(vectorOf(place, Vector2.UP))
    const center = start.plus(way.times(UNIT_RADIUS + PILLAR_RADIUS + PILLAR_GAP))
    if(center.distance(CENTER) < UNIT_RADIUS + PILLAR_RADIUS) return 0
    const walled = trial(measured, Vector2.UP, { side, place }, { center, radius: PILLAR_RADIUS })
    return Math.max(0, (walled?.target?.damage ?? 0) - damage)
}

/** How far a target must move to be said moved, in meters. */
const MOVED = 0.05

/** Did a block do anything to a target: hurt, heal, protect, mark or move it? */
function touched(change: Change): boolean {
    return change.damage > 0 || change.heal > 0 || change.shield > 0 || change.statuses.length > 0
        || change.move.length > MOVED
}

/** The share of the places off the way the unit faces at which a block must follow a target to be said to. */
const FOLLOWS = 0.7

/** How near the way to a target a facing or a move must be to be said to follow it, as a cosine. */
const ALIGNED = 0.9

/** What the trials with a target of a side show. */
interface SideTrials {
    readonly effects: readonly PlaceEffect[]
    readonly turns: boolean
    readonly moves: boolean
    readonly stride: number
}

function sideTrials(measured: Measured, side: Side): SideTrials {
    const effects: PlaceEffect[] = []
    let offAxis = 0
    let turned = 0
    let moved = 0
    let stride = 0
    const places = [...PLACES]
    // THE LIST GROWS AS FAR AS THE BLOCK REACHES //
    for(let at = 0; at < places.length; at++){
        const place = places[at]
        const found = trial(measured, Vector2.UP, { side, place })
        if(!found?.target) continue
        const { self, target } = found
        if(touched(target)){
            effects.push({
                place, damage: target.damage, nature: target.nature, heal: target.heal, shield: target.shield,
                statuses: target.statuses, shift: offsetOf(target.move, Vector2.UP),
                slam: target.move.length > MOVED ? slamOf(measured, side, place, target) : 0,
            })
            const furthest = place.across === 0 && place.ahead >= FAR_AHEAD[FAR_AHEAD.length - 1]
            if(furthest && place.ahead + FAR_STEP <= FAR_LIMIT){
                places.push({ across: 0, ahead: place.ahead + FAR_STEP })
            }
        }
        // The places the unit faces already tell nothing of whether it follows its target.
        const way = vectorOf(place, Vector2.UP).normalized!
        if(way.dot(Vector2.UP) > ALIGNED) continue
        offAxis++
        if(self.facing.dot(way) > ALIGNED) turned++
        const along = self.move.normalized
        if(along && self.move.length > 0.3 && along.dot(way) > ALIGNED){
            moved++
            stride = Math.max(stride, self.move.length)
        }
    }
    return {
        effects, stride,
        turns: offAxis > 0 && turned >= offAxis * FOLLOWS,
        moves: offAxis > 0 && moved >= offAxis * FOLLOWS,
    }
}

/**
 * What playing a subject does: one round of a small battle, the unit alone, then with a foe and with an ally
 * standing at each of {@link PLACES}, and further while it reaches.
 *
 * @param stats - Those of the unit that change how far it moves and reaches, none for a unit with nothing.
 * @param chainSize - How many cards the chain of the unit holds at most.
 */
export function measureSheet(subject: Subject, stats: ReachStats, chainSize: number): CardSheet {
    const measured = { subject, stats, chainSize }
    const alone = trial(measured, Vector2.UP, null)
    if(!alone) return EMPTY_SHEET
    // Facing another way tells a turn to a way of the arena from a turn relative to the unit.
    const aside = trial(measured, Vector2.RIGHT, null)
    const absolute = !!aside && aside.self.facing.distance(alone.self.facing) < 0.01
    const { self, summoned } = alone
    const foe = sideTrials(measured, "foe")
    const ally = sideTrials(measured, "ally")
    const faced = absolute
        ? { across: self.facing.x, ahead: self.facing.y }
        : offsetOf(self.facing, Vector2.UP)
    return {
        foe: foe.effects,
        ally: ally.effects,
        turnsToward: foe.turns ? "foe" : ally.turns ? "ally" : null,
        movesToward: foe.moves ? "foe" : ally.moves ? "ally" : null,
        stride: Math.max(foe.stride, ally.stride),
        reactions: alone.armed ? measureReactions(subject, { ...stats, chainSize }) : [],
        self: {
            move: offsetOf(self.move, Vector2.UP),
            facing: faced,
            absolute,
            damage: self.damage, heal: self.heal, shield: self.shield, statuses: self.statuses, summoned,
        },
    }
}
