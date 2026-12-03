import type { Pose } from "../Action"
import type { Area } from "../Area"
import type { Arena } from "../Arena"
import { Physics } from "../physics/Physics"
import type { Team } from "../Team"
import type { Unit } from "../Unit"

import { blockersAmong, isHiding, isLost, seenAmong, seesAll } from "./sight"
import type { Sighted } from "./sight"

/** What the rule of sight reads of a unit, as it was when frozen. */
export interface SightedUnit extends Sighted {
    readonly unit: Unit
}

/** The outline each eye of a team sees. */
export type SightFields = ReadonlyMap<Unit, Area>

/**
 * What the sight of a battle reads, frozen at one instant: what shows a battle later, behind it, asks it as
 * the battle stood then. Everything is computed on demand, what a team sees and its outlines once.
 */
export class SightView {


    constructor(
        units: readonly Unit[],
        public readonly fog: boolean,
        public readonly arena: Arena,
    ){
        this.#units = units.map(freeze)
        this.#byUnit = new Map(this.#units.map(each => [each.unit, each]))
    }


    /** Does a battle still read the same, down to the exact values? Nothing is allocated to tell. */
    public matches(units: readonly Unit[], fog: boolean, arena: Arena): boolean {
        if(fog !== this.fog || arena !== this.arena || units.length !== this.#units.length) return false
        return units.every((unit, index) => {
            const held = this.#units[index]
            return held.unit === unit && held.team === unit.team
                && held.position.equals(unit.position) && held.direction.equals(unit.direction)
                && held.hitbox === unit.hitbox && held.zone === unit.zone
                && held.alive === unit.alive && held.tangible === unit.tangible
                && held.concealed === unit.concealed && held.opaque === unit.opaque
                && held.sightRange === unit.sightRange && held.sightAngle === unit.sightAngle
        })
    }

    /** What was frozen of a unit, none for one that was not in the battle then. */
    public of(unit: Unit): SightedUnit|undefined {
        return this.#byUnit.get(unit)
    }

    /** The units a team sees, see {@link seenAmong}. */
    public seen(team: Team): ReadonlySet<Unit> {
        let seen = this.#seen.get(team)
        if(!seen){
            seen = new Set(seenAmong(team, this.#units, this.#units, this.fog, this.arena).map(each => each.unit))
            this.#seen.set(team, seen)
        }
        return seen
    }

    /** Does anything limit the sight of a team: a body stopping it, or one of its eyes not seeing all? */
    public limited(team: Team): boolean {
        const standing = this.#units.filter(each => each.alive && !isLost(each))
        if(isHiding(standing, this.fog, this.arena)) return true
        return eyesOf(team, standing).some(eye => !seesAll(eye))
    }

    /** The outlines the eyes of a team see, where the battle had them. */
    public fields(team: Team): SightFields {
        let fields = this.#fields.get(team)
        if(!fields){
            fields = this.#outline(team, this.#units)
            this.#fields.set(team, fields)
        }
        return fields
    }

    /**
     * The outlines the eyes of a team would see with one unit standing and facing otherwise, as an eye and as
     * what stops the sight: for drawing a move on its way only, never to tell who is seen.
     */
    public fieldsAt(team: Team, unit: Unit, { position, direction }: Pose): SightFields {
        return this.#outline(team, posed(this.#units, unit, { position, direction }))
    }

    /**
     * The outline the eye of one unit sees, as whoever knows only some of the units can tell: what they
     * do not know stops nothing. None for a unit with no eye.
     *
     * @param known - The units known, all of them when none is given.
     * @param moved - A unit standing and facing otherwise, for drawing a move on its way.
     */
    public fieldOf(
        unit: Unit, known: ReadonlySet<Unit>|null = null, moved?: Pose & { readonly unit: Unit },
    ): Area|undefined {
        let units = this.#units.filter(each => !known || each.unit === unit || known.has(each.unit))
        if(moved) units = posed(units, moved.unit, moved)
        const team = this.of(unit)?.team
        return team && this.#outline(team, units).get(unit)
    }


    readonly #units: readonly SightedUnit[]
    readonly #byUnit: ReadonlyMap<Unit, SightedUnit>
    readonly #seen = new Map<Team, ReadonlySet<Unit>>()
    readonly #fields = new Map<Team, SightFields>()

    #outline(team: Team, units: readonly SightedUnit[]): SightFields {
        const standing = units.filter(each => each.alive && !isLost(each))
        const blockers = blockersAmong(standing, this.fog)
        return Physics.scope(() => {
            const group = Physics.create({ bodies: blockers, arena: this.arena, walled: this.fog })
            return new Map(eyesOf(team, standing).map(eye => [eye.unit, Physics.field(group, eye)]))
        })
    }
}

/** The units with one of them standing and facing otherwise. */
function posed(units: readonly SightedUnit[], unit: Unit, { position, direction }: Pose): SightedUnit[] {
    return units.map(each => each.unit === unit ? { ...each, position, direction } : each)
}

/** The standing units of a team that have eyes: a body lying on the ground has none. */
function eyesOf(team: Team, standing: readonly SightedUnit[]): SightedUnit[] {
    return standing.filter(each => each.team === team && !each.zone)
}

/** What the rule of sight reads of a unit, kept as it is now. */
function freeze(unit: Unit): SightedUnit {
    const { team, position, direction, hitbox, zone, alive, tangible } = unit
    const { concealed, opaque, sightRange, sightAngle } = unit
    return {
        unit, team, position, direction, hitbox, zone, alive, tangible,
        concealed, opaque, sightRange, sightAngle,
    }
}
