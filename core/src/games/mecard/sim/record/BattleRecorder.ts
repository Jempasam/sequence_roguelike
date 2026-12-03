import { Scope } from "../../../../lifetime"
import type { Battle } from "../battle/Battle"
import { BLINKED } from "../battle/mecanic/blink/signals"
import { LEAPED } from "../battle/mecanic/leap/signals"
import { SHOVED } from "../battle/mecanic/push/signals"
import type { JumpSignal } from "../battle/mecanic/relocation/signals"
import { SWAPPED } from "../battle/mecanic/swap/signals"
import { TELEPORTED } from "../battle/mecanic/teleport/signals"
import { TURNED } from "../battle/mecanic/turn/signals"
import { WALKED } from "../battle/mecanic/walk/signals"
import type { SignalKey } from "../battle/ObserverMap"
import type { Unit } from "../battle/Unit"

import type { Fact, Happening, MoveWay } from "./Fact"

/** The signal each way of moving is told by. */
const MOVES: readonly (readonly [SignalKey<JumpSignal>, MoveWay])[] = [
    [WALKED, "walk"], [SHOVED, "shove"], [BLINKED, "blink"], [LEAPED, "leap"], [TELEPORTED, "teleport"],
    [SWAPPED, "swap"], [TURNED, "turn"],
]

/**
 * Writes down what a battle does, in the order it tells it: who moved, who was wounded, who was given what.
 *
 * @remarks
 * Plugged in as a screen is, it reads the signals of the battle and changes nothing of it.
 */
export class BattleRecorder {

    /** @param first - Who is behind what happens before the first card is activated, as a usable. */
    constructor(battle: Battle, first: Unit|null = null){
        this.#actor = first
        const { signals } = battle
        this.#observers = new Scope(
            // WHEN IT HAPPENS, AND WHO ACTS //
            battle.roundStarted.add(() => { this.#pass = 0 }),
            battle.passStarted.add(pass => { this.#pass = pass }),
            battle.roundEnding.add(() => { this.#actor = null }),
            signals.cardActivated.add(({ unit }) => { this.#actor = unit }),
            // WHAT HAPPENS //
            ...MOVES.map(([key, way]) => battle.observers.of(key).add(({ unit, from, to }) => {
                this.#note({ type: "moved", unit, way, from, to })
            })),
            signals.damaged.add(({ unit, amount, nature, source }) => {
                this.#note({ type: "damaged", unit, amount, nature }, source)
            }),
            signals.healed.add(({ unit, amount }) => this.#note({ type: "healed", unit, amount })),
            signals.heartAdded.add(({ unit, heart }) => {
                this.#note({ type: "heartsGained", unit, kind: heart.kind, count: 1 })
            }),
            signals.heartRemoved.add(({ unit, kind, indexes }) => {
                this.#note({ type: "heartsLost", unit, kind, count: indexes.length })
            }),
            signals.heartWounded.add(({ unit, kind, indexes }) => {
                this.#note({ type: "heartsLost", unit, kind, count: indexes.length })
            }),
            signals.heartReplaced.add(({ unit, kind, indexes, replacements }) => {
                this.#note({ type: "heartsLost", unit, kind, count: indexes.length })
                for(const heart of replacements){
                    this.#note({ type: "heartsGained", unit, kind: heart.kind, count: 1 })
                }
            }),
            signals.statusAdded.add(({ unit, type, level }) => {
                this.#note({ type: "statusSet", unit, status: type, level, added: true })
            }),
            signals.statusLeveled.add(({ unit, type, level }) => {
                this.#note({ type: "statusSet", unit, status: type, level, added: false })
            }),
            signals.statusRemoved.add(({ unit, type }) => {
                this.#note({ type: "statusRemoved", unit, status: type })
            }),
            signals.processStarted.add(({ unit, process }) => {
                this.#note({ type: "processStarted", unit, process })
            }),
            signals.modifierAdded.add(({ unit, stat }) => this.#note({ type: "modifierAdded", unit, stat })),
            signals.spawned.add(({ unit }) => this.#note({ type: "spawned", unit })),
            signals.died.add(({ unit }) => this.#note({ type: "died", unit })),
            signals.drawn.add(({ unit, card }) => this.#note({ type: "cardReceived", unit, card })),
            signals.usableUsed.add(({ unit, carried }) => {
                this.#note({ type: "usableUsed", unit, carried }, unit)
            }),
        )
    }


    /** What happened so far, the oldest first. */
    public readonly facts: Fact[] = []

    /** Write down nothing more. */
    public dispose(): void {
        this.#observers.remove()
    }


    readonly #observers: Scope
    #pass = 0
    #actor: Unit|null

    #note(happening: Happening, by: Unit|null = this.#actor): void {
        this.facts.push({ ...happening, pass: this.#pass, by })
    }
}
