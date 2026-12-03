import { Ground } from "../arena/Ground"
import type { Rng } from "../base/Rng"
import { UNIT_RADIUS } from "../battle/Unit"
import type { Kit } from "../catalog/kits"
import type { Monster } from "../catalog/monsters"
import type { Vector2 } from "../base/Vector2"
import type { Hero } from "../run/Hero"
import { ARENA_SIZE } from "../run/formation"

import type { FightStage, MonsterPose } from "./Fight"

/**
 * What a stage of a fight that makes no battle is given: where it stands, and what it does of each unit put
 * in.
 */
export interface SketchParts {
    readonly rng: Rng
    readonly level: number
    readonly layer: number

    /**
     * What it does of a monster put in, with where the ground finds it room unless the fight says. Nothing
     * by default.
     */
    add?(monster: Monster, pose: MonsterPose, at: Vector2): void
    addKit?(kit: Kit, pose: MonsterPose, at: Vector2): void
    addHero?(hero: Hero, pose: MonsterPose, at: Vector2): void
}

/**
 * A stage with the ground of an arena and no battle, for whatever reads what a fight puts in its arena
 * without
 * playing it: the icon of a fight, the monsters of a map, a test.
 */
export function sketchStage(parts: SketchParts): FightStage {
    const { rng, level, layer } = parts
    let ground = new Ground(ARENA_SIZE, ARENA_SIZE, null, rng)
    return {
        rng, level, layer,
        get ground() { return ground },
        arena: arena => (ground = new Ground(arena.shape.width, arena.shape.height, arena.shape, rng)),
        lay: () => {},
        layNear: () => {},
        add: (monster, pose = {}) => {
            const radius = UNIT_RADIUS * (monster.size ?? 1)
            const at = pose.position ?? ground.monster(radius, pose.rank, pose.side)
            parts.add?.(monster, pose, at)
        },
        addKit: (kit, pose = {}) => {
            parts.addKit?.(kit, pose, pose.position ?? ground.monster(UNIT_RADIUS, pose.rank, pose.side))
        },
        addHero: (hero, pose = {}) => {
            parts.addHero?.(hero, pose, pose.position ?? ground.monster(UNIT_RADIUS, pose.rank, pose.side))
        },
    }
}
