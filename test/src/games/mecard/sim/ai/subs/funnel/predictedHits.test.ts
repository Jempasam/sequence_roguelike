import { describe, expect, test } from "vitest"
import { Blocks } from "@game/core-src/games/mecard/sim/ai/subs/funnel/blocks"
import { predictedHits } from "@game/core-src/games/mecard/sim/ai/subs/funnel/predictedHits"
import { REWRITES } from "@game/core-src/games/mecard/sim/ai/subs/funnel/RewriteStore"
import { Scene } from "@game/core-src/games/mecard/sim/ai/subs/funnel/Scene"
import { RandomAi } from "@game/core-src/games/mecard/sim/ai/RandomAi"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { Team } from "@game/core-src/games/mecard/sim/battle/Team"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { CardChain } from "@game/core-src/games/mecard/sim/card/CardChain"
import { CONSEQUENCES } from "@game/core-src/games/mecard/sim/consequence/ConsequenceStore"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"

/** Our unit facing a foe some meters ahead which committed a slash, and what is predicted if it waits. */
function predicted(ahead: number) {
    const battle = new Battle(new Arena(9, 9), 1)
    const add = (name: string, y: number, direction: Vector2) => battle.add({
        name, team: new Team(name), controller: "player", position: new Vector2(4, y), direction,
        hearts: Heart.many(RED_HEART, 6), decks: [[]],
    })
    const unit = add("unit", 6, Vector2.UP)
    const foe = add("foe", 6 - ahead, Vector2.DOWN)
    battle.startRound()
    foe.hand.push(SLASH)
    battle.commit(foe, new CardChain([SLASH]))
    const blocksOf = (of: Unit) => new Blocks(of, battle.cardsOf(of), CONSEQUENCES, REWRITES)
    const scene = new Scene(battle, unit, "start", 0, new RandomAi(new Rng(1)))
    return predictedHits(scene, blocksOf(unit), blocksOf, { cards: [], usables: [] })
}

describe("predictedHits", () => {
    test("standing in front of a slash → a blow predicted", () => {
        expect(predicted(1).some(hit => hit.index === 1 && hit.amount > 0)).toBe(true)
    })

    test("standing out of its reach → nothing predicted", () => {
        expect(predicted(5)).toEqual([])
    })
})
