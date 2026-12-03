import { describe, expect, test } from "vitest"
import { Blocks } from "@game/core-src/games/mecard/sim/ai/subs/funnel/blocks"
import { seemsGoodWalk } from "@game/core-src/games/mecard/sim/ai/subs/funnel/chainSeemsGood"
import { SIGNALS } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { Weights } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import { REWRITES } from "@game/core-src/games/mecard/sim/ai/subs/funnel/RewriteStore"
import { Scene } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Scene"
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
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { TURNS } from "@game/core-src/games/mecard/sim/card/subs/movement/TurnCard"
import { BLEED } from "@game/core-src/games/mecard/sim/card/subs/status/StatusCards"
import { CONSEQUENCES } from "@game/core-src/games/mecard/sim/consequence/ConsequenceStore"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"
import { BLEEDING } from "@game/core-src/games/mecard/sim/status/subs/Wounds"

/** Weights under which no rule is left out. */
const WEIGHING = Object.fromEntries(SIGNALS.map(signal => [signal, 1])) as Weights

/** Where the units of a trial stand and what they see: `ahead` is the gap in front of the unit. */
interface Setting {
    readonly unit?: number
    readonly ahead?: number

    /** How far ahead of our unit an ally of it stands, none when not told. */
    readonly ally?: number

    /** What that ally committed. */
    readonly allyCards?: readonly Card[]
    readonly foe?: readonly Card[]

    /** The hearts of our unit. */
    readonly hearts?: number

    /** Is the foe bleeding already? */
    readonly bleeding?: boolean

    /** How far our unit sees, and how wide, in meters and degrees. */
    readonly sight?: { readonly range: number, readonly angle: number }
    readonly reach?: number
}

/** What the rules that read the imagined battle see of a chain played by a unit near a foe. */
function seen(cards: readonly Card[], setting: Setting = {}) {
    const { unit = 6, ahead = 1, ally, allyCards = [], foe = [], hearts = 6 } = setting
    const { bleeding, sight, reach } = setting
    const battle = new Battle(new Arena(9, 9), 1)
    const ours = new Team("unit")
    const add = (name: string, team: Team, y: number, direction: Vector2, life = 6) => battle.add({
        name, team, controller: "player", position: new Vector2(4, y), direction,
        hearts: Heart.many(RED_HEART, life), decks: [[]],
    })
    const self = add("unit", ours, unit, Vector2.UP, hearts)
    const other = add("foe", new Team("foe"), unit - ahead, Vector2.DOWN)
    const friend = ally === undefined ? null : add("ally", ours, unit - ally, Vector2.DOWN)
    if(bleeding) battle.applyStatus(other, BLEEDING, 2)
    if(sight){
        (self.stats.sightRange.base as number) = sight.range
        ;(self.stats.sightAngle.base as number) = sight.angle
    }
    battle.startRound()
    self.hand.push(...cards)
    other.hand.push(...foe)
    if(foe.length > 0) battle.commit(other, new CardChain(foe))
    if(friend && allyCards.length > 0){
        friend.hand.push(...allyCards)
        battle.commit(friend, new CardChain(allyCards))
    }
    const blocksOf = (of: Unit) => new Blocks(of, battle.cardsOf(of), CONSEQUENCES, REWRITES)
    const scene = new Scene(battle, self, "start", 0, new RandomAi(new Rng(1)))
    const walk = seemsGoodWalk(scene, WEIGHING, blocksOf(self), blocksOf, reach)
    return walk.signals({ cards, usables: [] })
}

describe("the end of a chain", () => {
    test("a foe close in front → crowded, a foe far away → not", () => {
        expect(seen([], { ahead: 1 }).endCrowd).toBe(1)
        expect(seen([], { ahead: 5 }).endCrowd).toBe(0)
    })

    test("a foe close behind → flanked, a foe close in front → not", () => {
        expect(seen([], { ahead: -2 }).endFlank).toBe(1)
        expect(seen([], { ahead: 2 }).endFlank).toBe(0)
    })

    test("an ally two meters off → the gap to it", () => {
        expect(seen([], { ahead: 4, ally: 2 }).endAllyGap).toBeCloseTo(2)
    })

    test("a unit against a wall → cornered, one in the middle → not", () => {
        expect(seen([], { unit: 1, ahead: -3 }).endCornered).toBe(1)
        expect(seen([], { unit: 5, ahead: 2 }).endCornered).toBe(0)
    })

    test("a foe within the reach told → ready, beyond it → not", () => {
        expect(seen([], { ahead: 1, reach: 2 }).endReadiness).toBe(1)
        expect(seen([], { ahead: 4, reach: 2 }).endReadiness).toBe(0)
    })

    test("a foe committed to a blow, three meters off → the gap to it", () => {
        expect(seen([], { ahead: 3, foe: [SLASH] }).endThreatGap).toBeCloseTo(3)
    })

    test("a unit that sees all around → no sight told", () => {
        expect(seen([], { ahead: 3 }).endSight).toBeUndefined()
    })

    test("a unit seeing a short way → the foes within it only", () => {
        const sight = { range: 2, angle: 360 }
        expect(seen([], { ahead: 1, sight }).endSight).toBe(1)
        expect(seen([], { ahead: 5, sight }).endSight).toBe(0)
    })
})

describe("the blocks of a chain", () => {
    test("two blows on the same foe → one foe hit", () => {
        expect(seen([SLASH, SLASH], { ahead: 1 }).foesHit).toBe(1)
    })

    test("a step into a wall → the stride the wall took", () => {
        expect(seen([STEP, STEP, STEP], { unit: 1, ahead: -3 }).lostStride).toBeGreaterThan(0)
    })

    test("a half turn away from the foe → an idle turn", () => {
        expect(seen([TURNS[16]], { ahead: 1 }).idleTurn).toBe(1)
    })

    test("a half turn toward the foe behind → no idle turn", () => {
        expect(seen([TURNS[16]], { ahead: -2 }).idleTurn).toBeUndefined()
    })

    test("a blow on a foe → the part of its life left that it takes", () => {
        const { foeShare, foeDamage } = seen([SLASH], { ahead: 1 })
        expect(foeShare).toBeCloseTo((foeDamage ?? 0) / 6)
        expect(foeShare).toBeGreaterThan(0)
    })

    test("a slash with the one an ally committed on the same foe → focused", () => {
        const setting = { ahead: 1, ally: 2, allyCards: [SLASH] }
        expect(seen([SLASH], setting).focusFire).toBeGreaterThan(0)
        expect(seen([SLASH], { ahead: 1, ally: 2 }).focusFire).toBe(0)
    })

    test("a bleeding blow on a bleeding foe → a stale status, on a healthy one → none", () => {
        expect(seen([BLEED], { ahead: 1, bleeding: true }).staleStatus).toBeGreaterThan(0)
        expect(seen([BLEED], { ahead: 1 }).staleStatus).toBe(0)
    })
})

describe("the foes where a chain ends", () => {
    test("behind the back of a foe close by → counted, in front of it → not", () => {
        expect(seen([], { ahead: -2 }).endBehind).toBe(1)
        expect(seen([], { ahead: 2 }).endBehind).toBe(0)
    })

    test("a foe holding a blow that reaches → counted, one too far → not", () => {
        expect(seen([], { ahead: 1, foe: [SLASH] }).endFoeReach).toBe(1)
        expect(seen([], { ahead: 5, foe: [SLASH] }).endFoeReach).toBe(0)
    })

    test("a foe against a wall → cornered, one in the middle → not", () => {
        expect(seen([], { unit: 4, ahead: 3 }).foeCornered).toBe(1)
        expect(seen([], { unit: 6, ahead: 2 }).foeCornered).toBe(0)
    })

    test("a blow guessed to take the last heart → lethal, hearts to spare → not", () => {
        expect(seen([], { ahead: 1, foe: [SLASH], hearts: 1 }).lethalTaken).toBe(1)
        expect(seen([], { ahead: 1, foe: [SLASH] }).lethalTaken).toBeUndefined()
    })
})
