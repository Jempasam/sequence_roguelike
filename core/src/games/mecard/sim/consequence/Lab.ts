import { Arena } from "../battle/Arena"
import { Battle } from "../battle/Battle"
import { Team } from "../battle/Team"
import type { Unit, UnitSpec } from "../battle/Unit"
import { CardChain } from "../card/CardChain"
import { WAIT } from "../card/subs/movement/Wait"
import { BattleRecorder } from "../record/BattleRecorder"

import { exchangeOf } from "./Exchange"
import type { Exchange } from "./Exchange"
import { stateOf } from "./Observation"
import type { Observation } from "./Observation"
import type { Body, Scenario } from "./Scenario"
import type { Stimulus } from "./Stimulus"
import type { Subject } from "./Subject"

/** A small battle set up, nothing played yet. */
interface Setup {
    readonly battle: Battle
    readonly holder: Unit
    readonly others: readonly Unit[]
}

function setUp(scenario: Scenario, subject: Subject): Setup {
    const battle = new Battle(new Arena(scenario.arena, scenario.arena), 1)
    const teams = new Map<string, Team>()
    const specOf = ({ team, ...body }: Body): UnitSpec => {
        const joined = teams.get(team) ?? new Team(team)
        teams.set(team, joined)
        return { ...body, team: joined, controller: "player", decks: [[]] }
    }
    const holder = battle.add(subject.equip(specOf(scenario.holder)))
    const others = scenario.others.map(body => battle.add(specOf(body)))
    for(const { center, radius } of scenario.pillars ?? []) battle.addPillar(center, radius)
    return { battle, holder, others }
}

/** Have a unit with no card to play wait a step, so it has a turn of its own. */
function wait(battle: Battle, unit: Unit): void {
    if((battle.planOf(unit)?.cards.length ?? 0) > 0) return
    unit.hand.push(WAIT)
    battle.commit(unit, new CardChain([WAIT]))
}

function failed(battle: Battle): boolean {
    return battle.events.some(event => event.type === "error")
}

/** Plays subjects in small battles, and tells what came of them. */
export class Lab {

    /**
     * Some rounds of a scenario with a subject, one by default, none when it cannot be played there. The
     * subject is played in the first one, its holder waiting through the others.
     */
    public run(scenario: Scenario, subject: Subject, rounds = 1): Observation|null {
        try {
            const { battle, holder, others } = setUp(scenario, subject)
            // THE ROUNDS //
            const recorder = new BattleRecorder(battle, holder)
            const before = [holder, ...others].map(unit => ({ unit, before: stateOf(unit) }))
            const entered = battle.units.length
            battle.startRound()
            const started = battle.units.length
            subject.start(battle, holder)
            battle.endPreparation()
            battle.playRound()
            const ends = [stateOf(holder)]
            for(let round = 1; round < rounds && battle.phase !== "over"; round++){
                battle.startRound()
                wait(battle, holder)
                battle.endPreparation()
                battle.playRound()
                ends.push(stateOf(holder))
            }
            if(failed(battle)) return null
            // WHAT CAME OF IT //
            const [observed, ...rest] = before.map(each => ({ ...each, after: stateOf(each.unit) }))
            return {
                holder: observed, others: rest, facts: recorder.facts, ends,
                bodies: { before: entered, started, after: battle.units.length },
            }
        }
        catch{
            // A subject that cannot be played there tells nothing.
            return null
        }
    }

    /**
     * A round where a subject is played, then a stimulus done to its holder once it has played its last step,
     * as long as the answers go on: before the round ends, while what lasts a round still stands.
     *
     * @param scenario - With the other of the stimulus as its first one.
     * @param goesOn - Told what each doing did: is it done once more?
     * @returns What each doing did, none when the subject cannot be played there.
     */
    public react(
        scenario: Scenario, subject: Subject, stimulus: Stimulus,
        goesOn: (done: readonly Exchange[]) => boolean,
    ): Exchange[]|null {
        try {
            const { battle, holder, others: [other] } = setUp(scenario, subject)
            const recorder = new BattleRecorder(battle, holder)
            const done: Exchange[] = []
            let fired = false
            const fire = (): void => {
                if(fired) return
                fired = true
                subject.act?.(battle, holder)
                do {
                    stimulus.place(holder, other)
                    done.push(exchangeOf(holder, other, recorder.facts, () => {
                        stimulus.trigger(battle, holder, other)
                    }))
                } while(holder.alive && other.alive && goesOn(done))
            }
            battle.startRound()
            subject.start(battle, holder)
            wait(battle, holder)
            // THE OTHER PLAYS A CARD TOO, SO WHAT TAKES THE LAST CARD OF AN ATTACKER FINDS ONE //
            wait(battle, other)
            battle.unitStepped.add(() => { if(!holder.hasSteps && other.lastPlayed) fire() })
            // A holder that never plays its last step is tried all the same as the round ends.
            battle.roundEnding.add(fire)
            battle.endPreparation()
            battle.playRound()
            return failed(battle) || done.length === 0 ? null : done
        }
        catch{
            return null
        }
    }
}

/** The lab every measure uses: it holds nothing from one trial to the next. */
export const LAB = new Lab()
