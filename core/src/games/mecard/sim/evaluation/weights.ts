/** What a card in hand, a status or a process weighs in the note of a round: a tenth of a heart. */
export const NUDGE = 0.1

/** What using a usable costs in the note of a round: below anything else, so any good it does wins. */
export const USABLE_COST = 0.01

/**
 * What a status gained by a unit is worth, by what it is to the unit and whose the unit is: a bonus for a
 * positive one on an ally and a negative one on a foe, a cost the other way round.
 */
export const STATUS_SIDES = {
    ally: { positive: 1, neutral: 0.5, negative: -1 },
    foe: { positive: -1, neutral: 0, negative: 1 },
} as const
