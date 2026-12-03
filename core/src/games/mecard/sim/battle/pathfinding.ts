import type { Vector2 } from "../base/Vector2"

import { Physics } from "./physics/Physics"
import { PATH_CELL } from "./physics/settings"
import type { Battle } from "./Battle"
import type { Unit } from "./Unit"

/**
 * The way a unit would walk from a point to a target, around the walls, the pillars and the others: the
 * points it turns at, the first one in a straight line from where it stands, the last one the target. When
 * no way leads there, it goes as near as it can. None when it cannot get any nearer than it stands.
 *
 * @remarks
 * A grid over the arena searched with A* by the physics engine, the bodies staying where they stand:
 * everything is read in a fixed order, with no chance, so a preview and the play both find the same way, on
 * every machine.
 *
 * @param turns - The most points wanted, from the first, all of them by default: fewer are found sooner.
 */
export function pathTo(battle: Battle, unit: Unit, from: Vector2, target: Unit, turns = Infinity): Vector2[] {
    const contact = unit.radius + target.radius + PATH_CELL
    if(from.distance(target.position) <= contact) return [target.position]
    const bodies = battle.bodies
    const others = bodies.filter(body => body !== unit)
    return Physics.scope(() => {
        const { arena } = battle
        // A UNIT THAT TAKES NO ROOM STANDS ANYWHERE, AND IS ONLY BLOCKED BY THE SCENERY //
        const stand = Physics.create({
            bodies: unit.tangible ? others.filter(body => body !== target) : [], arena,
        })
        const walk = Physics.create({
            bodies: unit.tangible ? others : others.filter(body => !body.touchable), arena,
        })
        const strikables = Physics.create({ bodies: others.filter(body => body.touchable) })
        const groups = { stand, walk, strikables }
        return Physics.findPath(groups, unit, from, target, contact, unit.bounded, turns)
    })
}
