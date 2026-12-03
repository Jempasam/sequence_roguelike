import { describe, expect, test } from "vitest"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { Team } from "@game/core-src/games/mecard/sim/battle/Team"
import { SLASH } from "@game/core-src/games/mecard/sim/card/subs/attack/Slash"
import { RoundJudge } from "@game/core-src/games/mecard/sim/evaluation/RoundJudge"
import { score } from "@game/core-src/games/mecard/sim/evaluation/score"
import { CardsInHand } from "@game/core-src/games/mecard/sim/evaluation/subs/CardsInHand"
import { LastingStatuses } from "@game/core-src/games/mecard/sim/evaluation/subs/LastingStatuses"
import { LineUp } from "@game/core-src/games/mecard/sim/evaluation/subs/LineUp"
import { OwnStatuses } from "@game/core-src/games/mecard/sim/evaluation/subs/OwnStatuses"
import { Spotting } from "@game/core-src/games/mecard/sim/evaluation/subs/Spotting"
import { Heart } from "@game/core-src/games/mecard/sim/heart/Heart"
import { RED_HEART } from "@game/core-src/games/mecard/sim/heart/subs/RedHeartKind"
import { DODGE } from "@game/core-src/games/mecard/sim/status/subs/Dodge"

/** A unit facing up and its foe a meter ahead, facing it, in a round being prepared. */
function facedOff() {
    const battle = new Battle(new Arena(9, 9), 1)
    const add = (name: string, y: number, direction: Vector2) => battle.add({
        name, team: new Team(name), controller: "player", position: new Vector2(4, y), direction,
        hearts: Heart.many(RED_HEART, 6), decks: [[]],
    })
    const unit = add("unit", 7, Vector2.UP)
    const foe = add("foe", 6, Vector2.DOWN)
    battle.startRound()
    return { battle, unit, foe }
}

describe("RoundJudge", () => {
    test("no rule → the life of each side", () => {
        const { battle, unit } = facedOff()
        expect(new RoundJudge(battle, unit, []).score()).toBe(score(battle, unit.team))
    })

    test("own life weighed half → each team counts half of its own hearts", () => {
        const { battle, unit, foe } = facedOff()
        const judge = new RoundJudge(battle, unit, [], { ownLife: 0.5, win: 5 })
        expect(judge.score()).toBe(-3)
        expect(judge.score(foe.team)).toBe(-3)
    })

    test("an amount charged → added to the team of the viewpoint alone", () => {
        const { battle, unit, foe } = facedOff()
        const judge = new RoundJudge(battle, unit, [])
        judge.charge(-0.5)
        expect(judge.score()).toBe(-0.5)
        expect(judge.score(foe.team)).toBe(0)
    })

    test("cards in hand → a tenth of a heart each, asked twice → told once", () => {
        const { battle, unit } = facedOff()
        unit.hand.push(SLASH, SLASH)
        const judge = new RoundJudge(battle, unit, [new CardsInHand()])
        expect(judge.score()).toBeCloseTo(0.2)
        expect(judge.score()).toBeCloseTo(0.2)
    })

    test("a status gained as the viewpoint acts → counted past the threshold", () => {
        const { battle, unit } = facedOff()
        const judge = new RoundJudge(battle, unit, [new LastingStatuses(1)])
        battle.applyStatus(unit, DODGE, 3)
        expect(judge.score()).toBeCloseTo(0.2)
    })

    test("a positive status of its own → twice a tenth of a heart", () => {
        const { battle, unit } = facedOff()
        const judge = new RoundJudge(battle, unit, [new OwnStatuses()])
        battle.applyStatus(unit, DODGE, 1)
        expect(judge.score()).toBeCloseTo(0.2)
    })

    test("disposed → a status gained later weighs nothing", () => {
        const { battle, unit } = facedOff()
        const judge = new RoundJudge(battle, unit, [new OwnStatuses()])
        judge.dispose()
        battle.applyStatus(unit, DODGE, 1)
        expect(judge.score()).toBe(0)
    })

    test("face to face → both teams aim and are exposed", () => {
        const { battle, unit, foe } = facedOff()
        const judge = new RoundJudge(battle, unit, [new LineUp({ exposed: -0.5, aim: 1 })])
        expect(judge.score()).toBeCloseTo(0.5)
        expect(judge.score(foe.team)).toBeCloseTo(0.5)
    })

    test("no fog → seeing a foe weighs nothing", () => {
        const { battle, unit } = facedOff()
        battle.fog = false
        expect(new RoundJudge(battle, unit, [new Spotting()]).score()).toBe(0)
    })

    test("standings → one for each team", () => {
        const { battle, unit } = facedOff()
        const standings = new RoundJudge(battle, unit, []).standings()
        expect(standings.map(each => each.total)).toEqual([0, 0])
    })
})
