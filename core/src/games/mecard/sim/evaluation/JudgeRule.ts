import type { Removable } from "../base/Observable"
import type { Battle } from "../battle/Battle"
import type { Team } from "../battle/Team"
import type { Unit } from "../battle/Unit"

/** What a rule knows of the round it judges. */
export interface Judging {
    readonly battle: Battle

    /** The unit the round is judged from: it acts before the first card does, as it uses its usables. */
    readonly viewpoint: Unit

    /**
     * The units that tell how a team stands: the viewpoint alone for its own team, every unit of another one.
     */
    members(team: Team): readonly Unit[]
}

/** One thing a round is worth to a team, added to the life of each side. A rule keeps nothing of a round. */
export interface JudgeRule {
    /**
     * Listen to the round as it plays, from the moment its judge is made.
     *
     * @param add - Told what a team gains, as it gains it.
     * @returns What listens, to remove once the round is judged.
     */
    plug?(judging: Judging, add: (team: Team, amount: number) => void): Removable[]

    /**
     * Tell what a team has as the battle stands now. It may be asked again once the battle went on.
     *
     * @param add - Told each amount the team has.
     */
    end?(judging: Judging, team: Team, add: (amount: number) => void): void
}
