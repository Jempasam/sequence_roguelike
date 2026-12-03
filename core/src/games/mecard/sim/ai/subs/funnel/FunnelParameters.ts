import type { TurnVariantName } from "./turnVariants"

/** The signals the rules of the heuristics give, each weighed by {@link FunnelParameters.weights}. */
export const SIGNALS = [
    "damage", "heal", "shield", "summon", "status", "move",
    "reachClosed", "reachOpened",
    "foeDamage", "allyDamage", "allyHeal", "allyShield", "allyStatus", "foeStatus", "endDistance",
    "cardSpent", "usableUsed",
    "foeKill", "allyKill", "wastedBlow", "earlyDamage", "minionDamage", "endFacing", "summonPlaced",
    "incomingDamage", "guardedDamage", "retaliationDamage", "retaliationStatus", "silencedDamage",
    "tickDamage",
    "pushedOutDamage", "wallSlam",
    "roughCardSpent", "roughUsableUsed",
    "roughHeal", "roughShield",
    "roughDeadCard", "roughTree",
    "roughEarlyCare", "roughSummonEarly",
    "roughRedundantStatus",
    "endCrowd", "endFlank", "endAllyGap", "endCornered", "endReadiness", "endThreatGap", "endSight",
    "foesHit", "lostStride", "idleTurn",
    "lethalTaken", "foeShare", "focusFire", "staleStatus", "endBehind", "endFoeReach", "foeCornered",
] as const

export type Signal = typeof SIGNALS[number]

/** What the rules saw of a chain: how much of each signal, none for what they did not see. */
export type Signals = Partial<Record<Signal, number>>

export type Weights = Readonly<Record<Signal, number>>

/**
 * What each signal weighs by default. `guardedDamage`, `silencedDamage` and `pushedOutDamage` weigh nothing:
 * a blow stopped is already left out of what we receive, so weighing it more would make waiting for a blow
 * better than getting out of its way.
 */
export const DEFAULT_WEIGHTS: Weights = {
    damage: 1, heal: 1, shield: 1, summon: 1, status: 0.1, move: 0.2,
    reachClosed: 1, reachOpened: -1,
    foeDamage: 1, allyDamage: -1, allyHeal: 1, allyShield: 1, allyStatus: 0.1, foeStatus: 0.1,
    endDistance: -0.05,
    cardSpent: -0.1, usableUsed: -0.1,
    foeKill: 3, allyKill: -3, wastedBlow: -0.5, earlyDamage: 0.3, minionDamage: 0.3, endFacing: 0.3,
    summonPlaced: 1,
    incomingDamage: -1, retaliationDamage: 1, retaliationStatus: 0.1, tickDamage: 1, wallSlam: 1,
    guardedDamage: 0, silencedDamage: 0, pushedOutDamage: 0,
    roughCardSpent: -0.1, roughUsableUsed: -0.1,
    roughHeal: 0, roughShield: 0,
    roughDeadCard: 0, roughTree: 0,
    roughEarlyCare: 0, roughSummonEarly: 0,
    roughRedundantStatus: 0,
    endCrowd: 0, endFlank: 0, endAllyGap: 0, endCornered: 0, endReadiness: 0, endThreatGap: 0, endSight: 0,
    foesHit: 0, lostStride: 0, idleTurn: 0,
    lethalTaken: 0, foeShare: 0, focusFire: 0, staleStatus: 0, endBehind: 0, endFoeReach: 0, foeCornered: 0,
}

/**
 * Where the heuristics think the others stand: where they stand as the round starts, or where they were seen
 * to stand at each pass of a round played with our unit doing nothing.
 */
export type Positions = "start"|"simulated"

/**
 * How a {@link FunnelAi} searches. Each `nb` of a level is how many candidates leave it: a level with no more
 * candidates than that is skipped, `Infinity` keeps them all.
 */
export interface FunnelParameters {
    /** The cards kept by `cardCanBeGood`. */
    readonly nbCardCanBeGood: number

    /** The valid chains, with their usables, looked at, at most: drawn at random past that. */
    readonly nbChainIsValid: number

    /** The chains kept by `chainCanBeGood`, which sees no geometry. */
    readonly nbChainCanBeGood: number

    /** The chains kept by `chainSeemsGood`, on an imagined battle: 1 plays no battle to choose. */
    readonly nbChainSeemsGood: number

    /** The chains kept after one round played: 1 plays no second round. */
    readonly nbChainIsGood: number

    /** The orders of the same cards `chainCanBeGood` keeps, at most, while others are left. */
    readonly nbChainCanBeGoodPerCardSet: number

    /**
     * The variants of the same cards in the same order `chainSeemsGood` keeps, at most, while others are
     * left.
     */
    readonly nbChainSeemsGoodPerSequence: number

    /** The ways a turn is tried to face. */
    readonly turnVariants: readonly TurnVariantName[]

    readonly positions: Positions

    /** How many levels of the AIs of the other units it calls to guess them, when nobody calls it. */
    readonly guessDepth: number

    readonly weights: Weights
}

export const FUNNEL_DEFAULTS: FunnelParameters = {
    nbCardCanBeGood: 10,
    nbChainIsValid: 300,
    nbChainCanBeGood: 100,
    nbChainSeemsGood: 60,
    nbChainIsGood: 5,
    nbChainCanBeGoodPerCardSet: Infinity,
    nbChainSeemsGoodPerSequence: Infinity,
    turnVariants: ["enemy", "enemyNext", "enemyLater", "away", "ally", "back", "right", "left"],
    positions: "simulated",
    guessDepth: 1,
    weights: DEFAULT_WEIGHTS,
}

/**
 * The weights of `funnel_simple`, searched for it by the `tune` command: they are adopted for how it plays,
 * not for a funnel that plays chains on copies of the battle.
 */
const SIMPLE_WEIGHTS: Weights = {
    ...DEFAULT_WEIGHTS,
    heal: 1.017, shield: 1.123, summon: 2.596, status: 0.522, move: 0.095,
    reachClosed: 1.062, reachOpened: -0.775,
    allyDamage: -1.048, allyHeal: 1.048, allyShield: 1.789, allyStatus: 0.109, foeStatus: 0.044,
    endDistance: 0.025, cardSpent: -0.237, usableUsed: 0.077,
    foeKill: 1.938, allyKill: -3.144, wastedBlow: -0.336, earlyDamage: 0.952, minionDamage: 0.314,
    endFacing: 0.5, summonPlaced: -0.185,
    incomingDamage: -1.19, guardedDamage: 0.063, retaliationDamage: 1.048, retaliationStatus: 0.105,
    silencedDamage: -0.079, tickDamage: 0.619, wallSlam: 1.048,
    roughCardSpent: -1.858, roughUsableUsed: 0.004,
    endCrowd: -0.068, endFlank: 0.048, endAllyGap: 0.159, endCornered: -0.105, endReadiness: -0.112,
    endThreatGap: 0.116, foesHit: -0.042, lostStride: -0.021, idleTurn: 0.038,
}

/** The `funnel` AIs of the catalog, by what each changes of {@link FUNNEL_DEFAULTS}. */
export const FUNNEL_PRESETS = {
    funnel: {},
    funnel_heuristic: { nbChainIsValid: 100, nbChainCanBeGood: 50, nbChainSeemsGood: 1 },
    funnel_simple: {
        nbChainIsValid: 30, nbChainCanBeGood: 10, nbChainSeemsGood: 1, nbChainIsGood: 1,
        positions: "start", weights: SIMPLE_WEIGHTS,
    },
    funnel_no_future: { nbChainIsGood: 1 },
    funnel_small: { nbChainIsValid: 10_000, nbChainCanBeGood: 100, nbChainSeemsGood: 20 },
    funnel_tiny: { nbChainIsValid: 5_000, nbChainCanBeGood: 50, nbChainSeemsGood: 10, nbChainIsGood: 3 },
    funnel_random: { nbChainIsValid: 5_000 },
    funnel_ultra_random: { nbChainIsValid: 1_000 },
    funnel_low_sim: { nbChainSeemsGood: 20 },
    funnel_ultra_low_sim: { nbChainSeemsGood: 10 },
    funnel_brute: {
        nbCardCanBeGood: Infinity, nbChainIsValid: Infinity, nbChainCanBeGood: Infinity,
        nbChainSeemsGood: Infinity, nbChainIsGood: Infinity,
    },
} as const satisfies Readonly<Record<string, Partial<FunnelParameters>>>

export type FunnelName = keyof typeof FUNNEL_PRESETS
