import { describe, expect, test } from "vitest"
import { Blocks } from "@game/core-src/games/mecard/sim/ai/subs/funnel/blocks"
import { seemsGoodWalk } from "@game/core-src/games/mecard/sim/ai/subs/funnel/chainSeemsGood"
import { DEFAULT_WEIGHTS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import { REWRITES } from "@game/core-src/games/mecard/sim/ai/subs/funnel/RewriteStore"
import { Scene } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Scene"
import { World } from "@game/core-src/games/mecard/sim/ai/subs/funnel/World"
import { RandomAi } from "@game/core-src/games/mecard/sim/ai/RandomAi"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { Team } from "@game/core-src/games/mecard/sim/battle/Team"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import type { Card } from "@game/core-src/games/mecard/sim/card/Card"
import { CardChain } from "@game/core-src/games/mecard/sim/card/CardChain"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { DODGE_CARD } from "@game/core-src/games/mecard/sim/card/subs/combat/DodgeCard"
import { PUSH } from "@game/core-src/games/mecard/sim/card/subs/combat/Push"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { CONSEQUENCES } from "@game/core-src/games/mecard/sim/consequence/ConsequenceStore"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"

/** Where the units of a trial stand, and what the foe committed. */
interface Setting {
    /** The place of our unit from the top, facing up. */
    readonly unit?: number

    /** How far ahead of our unit the foe stands. */
    readonly ahead?: number

    /** The hearts of the foe. */
    readonly hearts?: number

    readonly foe?: readonly Card[]
}

/** What the rules see of a chain played by a unit facing a foe. */
function seen(cards: readonly Card[], { unit = 6, ahead = 1, hearts = 6, foe = [] }: Setting = {}) {
    const battle = new Battle(new Arena(9, 9), 1)
    const add = (name: string, y: number, direction: Vector2, life: number) => battle.add({
        name, team: new Team(name), controller: "player", position: new Vector2(4, y), direction,
        hearts: Heart.many(RED_HEART, life), decks: [[]],
    })
    const ours = add("unit", unit, Vector2.UP, 6)
    const other = add("foe", unit - ahead, Vector2.DOWN, hearts)
    battle.startRound()
    ours.hand.push(...cards)
    other.hand.push(...foe)
    if(foe.length > 0) battle.commit(other, new CardChain(foe))
    const blocksOf = (of: Unit) => new Blocks(of, battle.cardsOf(of), CONSEQUENCES, REWRITES)
    const scene = new Scene(battle, ours, "start", 0, new RandomAi(new Rng(1)))
    const walk = seemsGoodWalk(scene, DEFAULT_WEIGHTS, blocksOf(ours), blocksOf)
    return { signals: walk.signals({ cards, usables: [] }), scene, blocks: blocksOf(ours) }
}

describe("the signals of a chain", () => {
    test("two blows taking more than the life of a foe → its life at most, and a kill", () => {
        const { signals } = seen([SLASH, SLASH], { hearts: 1 })
        expect(signals.foeDamage).toBe(1)
        expect(signals.foeKill).toBe(1)
    })

    test("a blow reaching nobody → wasted", () => {
        expect(seen([SLASH], { ahead: 5 }).signals.wastedBlow).toBe(1)
    })

    test("ending toward the foe → faced", () => {
        expect(seen([]).signals.endFacing).toBeCloseTo(1)
    })

    test("waiting in front of a slash → damage coming", () => {
        expect(seen([], { foe: [SLASH] }).signals.incomingDamage).toBeGreaterThan(0)
    })

    test("a dodge in front of a slash → the damage guarded", () => {
        const { signals } = seen([DODGE_CARD], { foe: [SLASH] })
        expect(signals.guardedDamage).toBeGreaterThan(0)
        expect(signals.incomingDamage ?? 0).toBe(0)
    })

    test("a push of a foe against a wall → a shock", () => {
        expect(seen([PUSH], { unit: 2 }).signals.wallSlam).toBeGreaterThan(0)
    })

    test("walking into a wall → stopped by it", () => {
        const { scene, blocks } = seen([], { unit: 1, ahead: -3 })
        const walked = blocks.of([STEP, STEP, STEP]).reduce((world, block) => {
            return world.after(block)
        }, World.start(scene))
        expect(walked.pose.position.y).toBeGreaterThanOrEqual(scene.unit.radius)
    })
})
