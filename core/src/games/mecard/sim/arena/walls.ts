import { Vector2 } from "../base/Vector2"
import { visual } from "../base/Visual"
import type { Battle } from "../battle/Battle"
import { Box } from "../battle/hitbox/Box"
import type { Unit } from "../battle/Unit"
import { Heart } from "../heart/Heart"
import { SOLID_HEART } from "../heart/subs/SolidHeartKind"

/** The key of the picture of the walls of a shaped arena: none is drawn, the arena draws its own walls. */
export const ARENA_WALL_KEY = "arena_wall"

/** Is a unit a wall of a shaped arena, which the arena draws and no sprite stands for? */
export function isArenaWall(unit: Unit): boolean {
    return unit.sprite.visual === ARENA_WALL_KEY
}

/**
 * Stand the walls of the shape of the arena of a battle in it: one body of the scenery for each rectangle of
 * wall inside its box, that blocks the steps, the shots and the sight, and that nothing aims at, touches or
 * moves. A plain rectangle has none.
 *
 * @returns The bodies laid out, in order.
 */
export function layWalls(battle: Battle): Unit[] {
    const { template } = battle.arena
    if(!template) return []
    return template.walls().map(wall => {
        const placed = battle.place(null, {
            name: "Mur", sprite: visual(ARENA_WALL_KEY), at: new Vector2(wall.x + wall.width / 2, wall.y + wall.height / 2),
            direction: Vector2.RIGHT, hitbox: new Box(wall.width, wall.height),
            hearts: [new Heart(SOLID_HEART)],
            targetable: false, touchable: false, movable: false, opaque: true,
        })
        if(!placed) throw new Error(`There is no room for the wall at ${wall.x}, ${wall.y}.`)
        return placed
    })
}
