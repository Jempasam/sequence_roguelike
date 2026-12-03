import type { JudgeRule } from "./JudgeRule"
import { CardsInHand } from "./subs/CardsInHand"
import { LastingStatuses } from "./subs/LastingStatuses"
import { LineUp } from "./subs/LineUp"
import type { LineWeights } from "./subs/LineUp"
import { OwnStatuses } from "./subs/OwnStatuses"
import { SPOT_WEIGHT, Spotting } from "./subs/Spotting"

/** What the note of a round adds to the life of each side. */
export interface Notation {
    /** How statuses weigh: by how long they last, a bonus for each one gained, or not at all. */
    readonly statuses: "lasting"|"own"|"none"

    /** Rounds a status must last for the first one to count, when they weigh by how long they last. */
    readonly threshold: number

    /** Do the cards kept in hand weigh? */
    readonly cardsInHand: boolean

    /** What standing in line with an enemy weighs, none for nothing. */
    readonly positions: LineWeights|null

    /** What each enemy seen weighs, 0 for nothing. */
    readonly spotting: number
}

/** The notation the best AIs share. */
export const STANDARD_NOTATION: Notation = {
    statuses: "lasting", threshold: 2, cardsInHand: true, positions: null, spotting: SPOT_WEIGHT,
}

/** The rules of a {@link RoundJudge} that notes as a notation says, in the order their amounts are added. */
export function rulesOf({ statuses, threshold, cardsInHand, positions, spotting }: Notation): JudgeRule[] {
    const rules: JudgeRule[] = []
    if(statuses === "lasting") rules.push(new LastingStatuses(threshold))
    if(statuses === "own") rules.push(new OwnStatuses())
    if(cardsInHand) rules.push(new CardsInHand())
    if(positions) rules.push(new LineUp(positions))
    if(spotting !== 0) rules.push(new Spotting(spotting))
    return rules
}
