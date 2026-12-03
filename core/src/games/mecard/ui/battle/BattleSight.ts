import type { Vector2 } from "../../sim/base/Vector2"
import type { Area } from "../../sim/battle/Area"
import type { SightFields, SightView } from "../../sim/battle/sight/SightView"
import { SCENERY_TEAM } from "../../sim/battle/Team"
import type { Team } from "../../sim/battle/Team"
import type { Unit } from "../../sim/battle/Unit"

import type { BattleScene } from "./BattleScene"

/** How long a unit takes to fade out of sight, or back into it, in seconds. */
const FADE_TIME = 0.25

/** How long the white flash of a unit of another team coming back into sight lasts, in seconds. */
const SPOT_TIME = 0.3

/** How opaque a unit shown while hidden is, how much that swings, and how fast, in radians per second. */
const HIDDEN_OPACITY = 0.5
const HIDDEN_SHIMMER = 0.1
const SHIMMER_SPEED = 4

/** How much of a unit shows: its fade, from 0 to 1, and what is left of its flash. */
interface Fade {
    share: number
    flash: number
}

/** What the fields are read from: the view, the team watching, and the unit on its way with its pose. */
type Read = readonly [SightView|null, Team|null, Unit?, Vector2?, Vector2?]

/**
 * What the players see of the arena: which units of the scene show, fading in and out, the zone each of
 * their units sees, and that of any other unit showing when asked. All come from the view of the battle the
 * scene is at, so they follow the replay. Which units show is only what the battle says; the zones alone
 * follow a unit on its way, between two views. Until its first update, everything shows.
 */
export class BattleSight {


    /**
     * The zone each unit of the team watching sees, none when nothing limits its sight: nothing stopping
     * it, and none of its units seeing less than all.
     */
    public get fields(): SightFields|null { return this.#fields }

    /** How many times the fields changed, so what draws them does it again only then. */
    public get revision(): number { return this.#revision }

    /**
     * Read the scene again, and let the fades go on.
     *
     * @param viewpoint - The team the arena is seen by, none to show all of it.
     * @returns Did a unit come into sight, or leave it?
     */
    public update(scene: BattleScene, viewpoint: Team|null, dt: number): boolean {
        this.#time += dt
        const { sight } = scene
        let changed = false
        for(const { unit, concealed } of scene.living){
            const held = this.#fades.get(unit)
            const hidden = this.#hidden(unit, sight, viewpoint, held !== undefined)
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
            if(concealed) this.#concealed.add(unit)
            else this.#concealed.delete(unit)
        }
        this.#readFields(scene, viewpoint)
        return changed
    }

    /**
     * The zone a unit showing sees, of any team but the scenery, none when nothing limits the sight of its
     * team. That of another team than the one watching is only cut by what the latter sees.
     */
    public fieldOf(unit: Unit): Area|undefined {
        if(!this.seen(unit)) return undefined
        const [sight, viewpoint] = this.#read
        if(unit.team === viewpoint) return this.#fields?.get(unit)
        if(!this.#others.has(unit)) this.#others.set(unit, this.#otherField(unit, sight, viewpoint))
        return this.#others.get(unit)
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
    #fields: SightFields|null = null
    #revision = 0

    /** What the fields were last read from. */
    #read: Read = [null, null]

    /** The zones of the units of other teams asked since then. */
    readonly #others = new Map<Unit, Area|undefined>()

    #time = 0

    /**
     * Is a unit out of sight, as the view says? One the view does not hold stays as it showed, a new one
     * showing only if it is of the team watching.
     */
    #hidden(unit: Unit, sight: SightView|null, viewpoint: Team|null, known: boolean): boolean {
        if(!sight || !viewpoint) return false
        if(sight.of(unit)) return !sight.seen(viewpoint).has(unit)
        return known ? this.#unseen.has(unit) : unit.team !== viewpoint
    }

    /**
     * Read the fields again, when what they are read from changed: those of the view, but for a unit on its
     * way, which is taken where the scene has it.
     */
    #readFields(scene: BattleScene, viewpoint: Team|null): void {
        const { sight, gliding } = scene
        const moving = gliding ? scene.of(gliding) : undefined
        const read: Read = [sight, viewpoint, moving?.unit, moving?.position, moving?.direction]
        const same = read.length === this.#read.length && read.every((each, at) => each === this.#read[at])
        if(same) return
        this.#read = read
        this.#others.clear()
        let fields: SightFields|null = null
        if(sight && viewpoint && sight.limited(viewpoint)){
            fields = moving ? sight.fieldsAt(viewpoint, moving.unit, moving) : sight.fields(viewpoint)
        }
        if(fields === this.#fields) return
        this.#fields = fields
        this.#revision++
    }

    /** The zone of a unit of another team than the one watching, from what the fields were last read from. */
    #otherField(unit: Unit, sight: SightView|null, viewpoint: Team|null): Area|undefined {
        const team = sight?.of(unit)?.team
        if(!sight || !team || team.name === SCENERY_TEAM || !sight.limited(team)) return undefined
        const [,, moving, position, direction] = this.#read
        const moved = moving && position && direction ? { unit: moving, position, direction } : undefined
        return sight.fieldOf(unit, viewpoint ? sight.seen(viewpoint) : null, moved)
    }
}
