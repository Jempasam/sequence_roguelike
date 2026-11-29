import { Vector2 } from "../../base/Vector2"
import type { Area } from "../Area"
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

/**
 * The units a team sees among some, in their order: its own and the scenery, then the others that are neither
 * hidden nor lost, and that one of its standing units has in sight. The one place the rule of sight is
 * written, for a battle as for the screen showing it, which is behind it.
 *
 * @remarks
 * With nothing to stop the sight and no unit of the team whose sight is limited, nothing is hidden by where
 * it stands, and no geometry is asked.
 *
 * @param units - Every unit of the battle: the eyes of the team are among them, and what stops their sight.
 * @param fog - Do the opaque bodies hide what stands behind them?
 */
export function seenAmong<S extends Sighted>(
    team: Team, targets: readonly S[], units: readonly Sighted[], fog: boolean,
): S[] {
    const isOwn = (target: Sighted): boolean => target.team === team || target.team.name === SCENERY_TEAM
    const isOpen = (target: Sighted): boolean => !target.concealed && !isLost(target)
    const blockers = blockersAmong(units, fog)
    if(blockers.length === 0 && units.every(unit => unit.team !== team || seesAll(unit))){
        return targets.filter(target => isOwn(target) || isOpen(target))
    }
    const others = targets.filter(target => !isOwn(target) && isOpen(target))
    const found = new Set<Sighted>(others.length > 0 ? lookedAt(team, others, units, blockers) : [])
    return targets.filter(target => isOwn(target) || found.has(target))
}

/** The targets the eyes of a team have in sight, past the blockers. */
function lookedAt<S extends Sighted>(
    team: Team, targets: readonly S[], units: readonly Sighted[], blockers: readonly Sighted[],
): S[] {
    const eyes = units.filter(unit => unit.team === team && unit.alive && !unit.zone && !isLost(unit))
    if(eyes.length === 0) return []
    return Physics.scope(() => {
        const group = Physics.create({ bodies: blockers })
        return Physics.seen(group, eyes, Physics.create({ bodies: targets }))
    })
}
