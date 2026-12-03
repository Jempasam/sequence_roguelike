import type { Side } from "../../../consequence/CardSheet"
import type { Vector2 } from "../../../base/Vector2"
import { pathTo } from "../../../battle/pathfinding"
import { nearestTurn, TURNS } from "../../../card/subs/movement/TurnCard"
import type { TurnCard } from "../../../card/subs/movement/TurnCard"

import type { World } from "./World"

/** The ways a turn may be tried to face, by their names. */
export const TURN_VARIANT_NAMES = [
    "enemy", "enemyNext", "enemyLater", "away", "enemyPath", "ally", "back", "right", "left", "all",
] as const

export type TurnVariantName = typeof TURN_VARIANT_NAMES[number]

/** The turns a variant gives in a world, none when what it aims at does not exist. */
export type TurnVariant = (world: World) => readonly TurnCard[]

/** The turn nearest to a direction, none for no direction. */
function facing(direction: Vector2): readonly TurnCard[] {
    return direction.length === 0 ? [] : [TURNS[nearestTurn(direction)]]
}

/** The turn toward where the nearest unit of a side is, `passes` after the one the turn plays in. */
function toward(side: Side, passes = 0): TurnVariant {
    return world => {
        const index = world.nearest(side)
        if(index === null) return []
        return facing(world.positionOf(index, world.pass + passes).minus(world.pose.position))
    }
}

export const TURN_VARIANTS: Readonly<Record<TurnVariantName, TurnVariant>> = {
    enemy: toward("foe"),
    enemyNext: toward("foe", 1),
    enemyLater: toward("foe", 2),
    away: world => {
        const index = world.nearest("foe")
        return index === null ? [] : facing(world.pose.position.minus(world.positionOf(index)))
    },
    enemyPath: world => {
        const index = world.nearest("foe")
        if(index === null) return []
        const { view, unit } = world.scene
        const [waypoint] = pathTo(view, unit, world.pose.position, view.units[index], 1)
        return waypoint ? facing(waypoint.minus(world.pose.position)) : []
    },
    ally: toward("ally"),
    back: world => facing(world.pose.direction.opposite),
    right: world => facing(world.pose.direction.right),
    left: world => facing(world.pose.direction.left),
    all: () => TURNS,
}

/** The turns of some variants in a world, each direction once. */
export function turnCandidates(names: readonly TurnVariantName[], world: World): TurnCard[] {
    return [...new Set(names.flatMap(name => TURN_VARIANTS[name](world)))]
}
