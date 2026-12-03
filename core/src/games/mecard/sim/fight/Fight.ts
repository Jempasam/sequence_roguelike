import type { Ground, Rank } from "../arena/Ground"
import type { Rng } from "../base/Rng"
import type { Vector2 } from "../base/Vector2"
import type { Battle } from "../battle/Battle"
import type { Controller } from "../battle/Unit"
import type { Kit } from "../catalog/kits"
import type { Monster } from "../catalog/monsters"
import type { HazardType } from "../hazard/HazardType"
import type { Hero } from "../run/Hero"

import type { FightArena, FightType } from "./FightType"

/** How a fight ended for the party. */
export type FightResult = "won"|"lost"

/** How a monster stands in the arena, where it does not stand as the others do. */
export interface MonsterPose {
    /**
     * Where it stands exactly, nothing drawn. Else the {@link Ground} places it from its {@link rank} and its
     * {@link side}.
     */
    readonly position?: Vector2

    /** How far ahead among the monsters it wishes to stand, the middle by default. */
    readonly rank?: Rank

    /** How far to the right it wishes to stand, from 0 to 1, the middle by default. */
    readonly side?: number

    /** Where it looks: down, toward the party, by default. */
    readonly direction?: Vector2

    /** What plays it: the bot of the run by default. */
    readonly controller?: Controller
}

/**
 * All a fight may do to set its monsters: say how hard the floor is and where the place lies, draw from the
 * random numbers of the run, and put monsters in the arena.
 */
export interface FightStage {
    /** The random numbers of the run. */
    readonly rng: Rng

    /**
     * How hard the floor is, from 1: past the first, a monster has one more heart for each level, and the
     * monsters and the kits play more cards and carry copies of the power.
     */
    readonly level: number

    /** The row of the map the place lies in, from 0. */
    readonly layer: number

    /** The ground of the arena as it is now: the plain square of nine meters until the fight {@link arena}s. */
    readonly ground: Ground

    /**
     * Fight in an arena of a shape rather than the plain square, the party standing again in it. A fight
     * that does this does it first, before it puts a unit in: it is an error afterwards.
     *
     * @returns The ground of the arena.
     */
    arena(arena: FightArena): Ground

    /** Lay a hazard out exactly at a spot of the arena, where it faces, its own by default. */
    lay(hazard: HazardType, at: Vector2, direction?: Vector2): void

    /**
     * Lay a hazard out where the {@link Ground} finds room closest to what is wished: a side from 0, the left, to 1,
     * the right, and a depth from 0, the monsters' side, to 1, the party's.
     */
    layNear(hazard: HazardType, side: number, depth: number, direction?: Vector2): void

    /** Put a monster in the arena, on the side of the monsters. */
    add(monster: Monster, pose?: MonsterPose): void

    /** Put a kit in the arena, on the side of the monsters: a character as the party's are, with its own cards, items and usables. */
    addKit(kit: Kit, pose?: MonsterPose): void

    /** Put a character already made in the arena, on the side of the monsters: one of a game of the past, as it stood. */
    addHero(hero: Hero, pose?: MonsterPose): void
}

/**
 * A fight of the journey, as a place holds it: the battle of the party against some monsters. A halt that
 * follows a won fight is told of it, to give what the fight gave.
 */
export interface Fight {
    /** The fight it is. */
    readonly type: FightType

    /** The monsters it holds, whoever asks: a halt that follows it, a screen. */
    readonly monsters: readonly Monster[]

    /** The battle of the party against the monsters, its first round left for whoever shows it to start. */
    readonly battle: Battle

    /**
     * Take the party back from the battle, once over: their hearts and what they carry, as the battle left
     * them. A character who fell in a won battle stands up again with one heart.
     *
     * @throws {@link Error} When the battle is not over.
     */
    finish(): FightResult
}
