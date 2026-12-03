import type { Battle } from "../battle/Battle"
import type { Team } from "../battle/Team"

/** How the life of the sides and the end of a battle weigh in the note of a team. */
export interface ScoreWeights {
    /** What each heart left to the team noted weighs, a heart of the others weighing 1. */
    readonly ownLife: number

    /** What a win adds, a loss taking as much. */
    readonly win: number
}

/** The weights the AIs share. */
export const STANDARD_SCORE: ScoreWeights = { ownLife: 1, win: 1000 }

/** What a battle gives a team now: its life left against the others', a win or a loss weighing a lot. */
export function score(battle: Battle, team: Team, weights: ScoreWeights = STANDARD_SCORE): number {
    const { ownLife, win } = weights
    let total = 0
    for(const unit of battle.units){
        if(unit.decisive) total += unit.team === team ? ownLife * unit.life : -unit.life
    }
    if(battle.phase === "over") total += battle.winner === team ? win : battle.winner === null ? 0 : -win
    return total
}
