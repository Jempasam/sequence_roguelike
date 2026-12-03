import { Vector2 } from "../../base/Vector2"
import type { Area } from "../Area"
import type { Arena } from "../Arena"
import { Physics } from "../physics/Physics"
import type { Eye } from "../physics/Physics"
import { SCENERY_TEAM } from "../Team"
import type { Team } from "../Team"

/**
 * Where a view of the battle puts a unit its viewer does not see, far out of any arena: nobody knows where it
 * stands.
 */
export const LOST_POSITION: Vector2 = new Vector2(-1000, -1000)

/** Is it nowhere to be known: a unit a view sent out of the arena, since its viewer does not see it? */
export function isLost({ position }: { readonly position: Vector2 }): boolean {
    return position.x <= LOST_POSITION.x / 2
}

/** What the rule of sight reads of a unit: a unit is one, and so is what a screen shows of it. */
export interface Sighted extends Eye {
    readonly team: Team
    readonly alive: boolean
    readonly tangible: boolean

    /** The ground it covers, for a body lying on it, which has no eyes, none for one standing. */
    readonly zone: Area|null

    /** Is it hidden from the other teams? */
    readonly concealed: boolean

    /** Does its body stop the sight, in a battle with fog? */
    readonly opaque: boolean
}

/** Does an eye see as far as anything lies, all around? */
export function seesAll({ sightRange, sightAngle }: Eye): boolean {
    return sightRange === Infinity && sightAngle >= 360
}

/** The bodies that stop the sight: the opaque ones standing, none in a battle with no fog. */
export function blockersAmong<S extends Sighted>(units: readonly S[], fog: boolean): S[] {
    if(!fog) return []
    return units.filter(unit => unit.alive && unit.tangible && unit.opaque && !isLost(unit))
}

/** Does anything stop a sight: a body, or a wall inside the arena, none in a battle with no fog? */
export function isHiding(units: readonly Sighted[], fog: boolean, arena: Arena): boolean {
    return fog && (arena.walls.length > 0 || blockersAmong(units, fog).length > 0)
}

/**
 * Does where the units stand hide none from a team: nothing stopping the sight, and none of its units seeing
 * less than all?
 */
export function seesEverywhere(team: Team, units: readonly Sighted[], fog: boolean, arena: Arena): boolean {
    return !isHiding(units, fog, arena) && units.every(unit => unit.team !== team || seesAll(unit))
}

/**
 * The units a team sees among some, in their order: its own and the scenery, then the others that are neither
 * hidden nor lost, and that one of its standing units has in sight. The one place the rule of sight is
 * written.
 *
 * @remarks
 * With nothing to stop the sight and no unit of the team whose sight is limited, nothing is hidden by where
 * it stands, and no geometry is asked.
 *
 * @param units - Every unit of the battle: the eyes of the team are among them, and what stops their sight.
 * @param fog - Do the opaque bodies and the walls hide what stands behind them?
 * @param arena - Where they stand: its walls stop the sight too.
 */
export function seenAmong<S extends Sighted>(
    team: Team, targets: readonly S[], units: readonly Sighted[], fog: boolean, arena: Arena,
): S[] {
    const isOwn = (target: Sighted): boolean => target.team === team || target.team.name === SCENERY_TEAM
    const isOpen = (target: Sighted): boolean => !target.concealed && !isLost(target)
    const everywhere = seesEverywhere(team, units, fog, arena)
    if(everywhere) return targets.filter(target => isOwn(target) || isOpen(target))
    const others = targets.filter(target => !isOwn(target) && isOpen(target))
    const eyes = units.filter(unit => unit.team === team && unit.alive && !unit.zone && !isLost(unit))
    const found = new Set<Sighted>(others.length === 0 || eyes.length === 0 ? [] : Physics.scope(() => {
        const group = Physics.create({ bodies: blockersAmong(units, fog), arena, walled: fog })
        return Physics.seen(group, eyes, Physics.create({ bodies: others }))
    }))
    return targets.filter(target => isOwn(target) || found.has(target))
}
