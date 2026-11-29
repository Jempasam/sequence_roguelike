import type { TurnVariantName } from "./turnVariants"

/** The signals the rules of the heuristics give, each weighed by {@link FunnelParameters.weights}. */
export const SIGNALS = [
    "damage", "heal", "shield", "summon", "status", "move",
    "reachClosed", "reachOpened",
    "foeDamage", "allyDamage", "allyHeal", "allyShield", "allyStatus", "foeStatus", "endDistance",
    "cardSpent", "usableUsed",
] as const

export type Signal = typeof SIGNALS[number]

/** What the rules saw of a chain: how much of each signal, none for what they did not see. */
export type Signals = Partial<Record<Signal, number>>

export type Weights = Readonly<Record<Signal, number>>

export const DEFAULT_WEIGHTS: Weights = {
    damage: 1, heal: 1, shield: 1, summon: 1, status: 0.1, move: 0.2,
    reachClosed: 1, reachOpened: -1,
    foeDamage: 1, allyDamage: -1, allyHeal: 1, allyShield: 1, allyStatus: 0.1, foeStatus: 0.1,
    endDistance: -0.05,
    cardSpent: -0.1, usableUsed: -0.1,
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

/** The `funnel` AIs of the catalog, by what each changes of {@link FUNNEL_DEFAULTS}. */
export const FUNNEL_PRESETS = {
    funnel: {},
    funnel_heuristic: { nbChainIsValid: 100, nbChainCanBeGood: 50, nbChainSeemsGood: 1 },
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
