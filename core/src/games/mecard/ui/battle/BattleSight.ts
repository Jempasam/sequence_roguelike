import type { Area } from "../../sim/battle/Area"
import type { Battle } from "../../sim/battle/Battle"
import { Physics } from "../../sim/battle/physics/Physics"
import { blockersAmong, isLost, seenAmong, seesAll } from "../../sim/battle/sight/sight"
import type { Sighted } from "../../sim/battle/sight/sight"
import type { Team } from "../../sim/battle/Team"
import type { Unit } from "../../sim/battle/Unit"

import type { BattleScene, SceneUnit } from "./BattleScene"

/** How long a unit takes to fade out of sight, or back into it, in seconds. */
const FADE_TIME = 0.25

/** How long the white flash of a unit of another team coming back into sight lasts, in seconds. */
const SPOT_TIME = 0.3

/** How opaque a unit shown while hidden is, how much that swings, and how fast, in radians per second. */
const HIDDEN_OPACITY = 0.5
const HIDDEN_SHIMMER = 0.1
const SHIMMER_SPEED = 4

/** What the rule of sight reads of a unit, as the screen shows it. */
interface Looked extends Sighted {
    readonly unit: Unit
}

/** A unit of the scene as the rule of sight reads it: where and how the replay has it. */
function lookedAt(shown: SceneUnit): Looked {
    const { unit, position, direction, alive, concealed, sightRange, sightAngle } = shown
    const { team, hitbox, tangible, zone, opaque } = unit
    return {
        unit, team, position, direction, hitbox, alive, tangible, zone,
        concealed, opaque, sightRange, sightAngle,
    }
}

/** How much of a unit shows: its fade, from 0 to 1, and what is left of its flash. */
interface Fade {
    share: number
    flash: number
}

/**
 * What the players see of the arena: which units of the scene show, fading in and out, and the zone each of
 * their units sees, read from the scene so it follows the replay. Until its first update, everything shows.
 */
export class BattleSight {


    /**
     * The zone each unit of the team watching sees, none when nothing limits its sight: nothing stopping
     * it, and none of its units seeing less than all.
     */
    public get fields(): ReadonlyMap<Unit, Area>|null { return this.#fields }

    /** How many times the fields changed, so what draws them does it again only then. */
    public get revision(): number { return this.#revision }

    /**
     * Read the scene again, and let the fades go on.
     *
     * @param viewpoint - The team the arena is seen by, none to show all of it.
     * @returns Did a unit come into sight, or leave it?
     */
    public update(scene: BattleScene, battle: Battle, viewpoint: Team|null, dt: number): boolean {
        this.#time += dt
        const looked = scene.living.map(lookedAt)
        const seen = new Set(viewpoint ? seenAmong(viewpoint, looked, looked, battle.fog) : looked)
        let changed = false
        for(const each of looked){
            const { unit } = each
            const hidden = !seen.has(each)
            const held = this.#fades.get(unit)
            // A unit shown for the first time is there at once, or not at all.
            const fade = held ?? { share: hidden ? 0 : 1, flash: 0 }
            if(!held) this.#fades.set(unit, fade)
            if(hidden !== this.#unseen.has(unit)){
                changed = true
                if(hidden) this.#unseen.add(unit)
                else {
                    this.#unseen.delete(unit)
                    if(held && unit.team !== viewpoint) fade.flash = 1
                }
            }
            const step = dt / FADE_TIME
            fade.share = hidden ? Math.max(0, fade.share - step) : Math.min(1, fade.share + step)
            fade.flash = Math.max(0, fade.flash - dt / SPOT_TIME)
            if(each.concealed) this.#concealed.add(unit)
            else this.#concealed.delete(unit)
        }
        this.#readFields(looked, battle, viewpoint)
        return changed
    }

    /** Does a unit show on the arena: seen by the team watching, whatever is left of its fade? */
    public seen(unit: Unit): boolean {
        return !this.#unseen.has(unit)
    }

    /** How opaque a unit is drawn, from 0 to 1: fading out of sight, shimmering while shown though hidden. */
    public opacity(unit: Unit): number {
        const share = this.#fades.get(unit)?.share ?? 1
        if(!this.#concealed.has(unit)) return share
        return share * (HIDDEN_OPACITY + HIDDEN_SHIMMER * Math.sin(this.#time * SHIMMER_SPEED))
    }

    /** How much of a unit is lit white, from 0 to 1, as it comes back into sight. */
    public flash(unit: Unit): number {
        return this.#fades.get(unit)?.flash ?? 0
    }


    readonly #fades = new WeakMap<Unit, Fade>()
    readonly #unseen = new WeakSet<Unit>()
    readonly #concealed = new WeakSet<Unit>()
    #fields: ReadonlyMap<Unit, Area>|null = null
    #revision = 0

    /** What the fields were last read from. */
    #key = ""

    #time = 0

    /** Read the fields again, when what they are read from changed. */
    #readFields(looked: readonly Looked[], battle: Battle, viewpoint: Team|null): void {
        const standing = looked.filter(each => !isLost(each))
        const eyes = standing.filter(each => each.team === viewpoint && !each.zone)
        const blockers = blockersAmong(standing, battle.fog)
        const limited = viewpoint !== null && (blockers.length > 0 || eyes.some(eye => !seesAll(eye)))
        const pose = ({ position, direction, hitbox }: Looked): string => {
            return [position.x, position.y, direction.x, direction.y, hitbox.reach].map(each => each.toFixed(3)).join(",")
        }
        const { width, height } = battle.arena
        const key = limited
            ? [
                width, height,
                ...eyes.map(eye => `${pose(eye)},${eye.sightRange},${eye.sightAngle}`),
                "|", ...blockers.map(pose),
            ].join(";")
            : ""
        if(key === this.#key) return
        this.#key = key
        this.#revision++
        if(!limited){
            this.#fields = null
            return
        }
        this.#fields = Physics.scope(() => {
            const group = Physics.create({ bodies: blockers, arena: battle.arena })
            return new Map(eyes.map(eye => [eye.unit, Physics.field(group, eye)]))
        })
    }
}
