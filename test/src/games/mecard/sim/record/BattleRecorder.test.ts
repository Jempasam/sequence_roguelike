import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { Team } from "@game/core-src/games/mecard/sim/battle/Team"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { CardChain } from "@game/core-src/games/mecard/sim/card/CardChain"
import type { Card } from "@game/core-src/games/mecard/sim/card/Card"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"
import { BattleRecorder } from "@game/core-src/games/mecard/sim/record/BattleRecorder"

/** A round where a unit plays some cards, a foe standing right ahead of it. */
function played(cards: readonly Card[]) {
    const battle = new Battle(new Arena(9, 9), 1)
    const add = (name: string, y: number) => battle.add({
        name, team: new Team(name), controller: "player", position: new Vector2(4, y), direction: Vector2.UP,
        hearts: Heart.many(RED_HEART, 6), decks: [[]],
    })
    const unit = add("unit", 7)
    const foe = add("foe", 6)
    const recorder = new BattleRecorder(battle)
    battle.startRound()
    unit.hand.push(...cards)
    battle.commit(unit, new CardChain(cards))
    battle.endPreparation()
    battle.playRound()
    return { unit, foe, recorder }
}

describe("BattleRecorder", () => {
    test("a blow → the wound of the foe, by who struck, in its pass", () => {
        const { unit, foe, recorder } = played([SLASH])
        const wound = recorder.facts.find(fact => fact.type === "damaged" && fact.unit === foe)
        expect(wound?.by).toBe(unit)
        expect(wound?.pass).toBe(1)
    })

    test("a step → a walk of the unit", () => {
        const { unit, recorder } = played([STEP])
        const walk = recorder.facts.find(fact => fact.type === "moved" && fact.unit === unit)
        expect(walk?.type === "moved" && walk.way).toBe("walk")
    })

    test("disposed → nothing more written", () => {
        const battle = new Battle(new Arena(9, 9), 1)
        const recorder = new BattleRecorder(battle)
        recorder.dispose()
        battle.add({
            name: "late", team: new Team("late"), controller: "player", position: new Vector2(4, 4),
            direction: Vector2.UP, hearts: Heart.many(RED_HEART, 1), decks: [[]],
        })
        battle.startRound()
        expect(recorder.facts).toEqual([])
    })
})
