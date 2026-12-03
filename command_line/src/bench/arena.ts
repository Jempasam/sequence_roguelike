import { DeckAi } from "@game/core-src/games/mecard/sim/ai/Bot"
import { BEST_AI } from "@game/core-src/games/mecard/sim/ai/catalog"
import { askAi } from "@game/core-src/games/mecard/sim/ai/UnitController"
import { Rng } from "@game/core-src/games/mecard/sim/base/Rng"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { Arena } from "@game/core-src/games/mecard/sim/battle/Arena"
import { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { pathTo } from "@game/core-src/games/mecard/sim/battle/pathfinding"
import { Team } from "@game/core-src/games/mecard/sim/battle/Team"
import { COURTYARD, DEEP_GALLERY, DOCKSIDE, GALLEON_DECK } from "@game/core-src/games/mecard/sim/catalog/arenas"
import { ARCHER_KIT, LANCER_KIT, SWORDSMAN_KIT } from "@game/core-src/games/mecard/sim/catalog/kits"
import { ARCHER, GOBLIN, SHIELD_GUARD } from "@game/core-src/games/mecard/sim/catalog/monsters"
import { ARENA_SIZE, monsterStart, partyStarts } from "@game/core-src/games/mecard/sim/run/formation"
import { foeOf, heroOf, heroSpec } from "@game/core-src/games/mecard/sim/run/Hero"
import type { FightArena } from "@game/core-src/games/mecard/sim/fight/FightType"

const HEROES = [SWORDSMAN_KIT, ARCHER_KIT, LANCER_KIT]
const MONSTERS = [GOBLIN, GOBLIN, ARCHER, ARCHER, SHIELD_GUARD]

/** What is measured, how many times, and what a time of it is a time of. */
const MEASURES = [
    { name: "clone", repetitions: 300 },
    { name: "round", repetitions: 40 },
    { name: "path", repetitions: 300 },
    { name: "decision", repetitions: 12 },
] as const

type Measure = typeof MEASURES[number]["name"]

/** A place measured: a shaped arena, or the plain square, with the pillars standing in it. */
interface Place {
    readonly name: string
    readonly arena: FightArena|null
    readonly pillars?: readonly Vector2[]
}

/**
 * The places measured, the empty square first: what the others are compared to. A fight of the game
 * always lays hazards in the square, so the one with pillars tells what such a fight already costs.
 */
const PLACES: readonly Place[] = [
    { name: "carré 9x9", arena: null },
    { name: "carré 9x9, 3 piliers", arena: null, pillars: [2.5, 4.5, 6.5].map(x => new Vector2(x, 4.5)) },
    { name: "cour d'honneur", arena: COURTYARD },
    { name: "galerie profonde", arena: DEEP_GALLERY },
    { name: "quai", arena: DOCKSIDE },
    { name: "pont du galion", arena: GALLEON_DECK },
]

/** The radius of the pillars of the square, in meters. */
const PILLAR_RADIUS = 0.4

/** The rounds a battle plays before a new one is made, so those measured are of a fight going on. */
const ROUNDS_A_BATTLE = 5

/** The same units in a place, the same for the same seed. */
function battleIn(place: Place, seed: number): Battle {
    const { arena: shape } = place
    const arena = shape ? Arena.shaped(shape.shape) : new Arena(ARENA_SIZE, ARENA_SIZE)
    const battle = new Battle(arena, seed)
    for(const pillar of place.pillars ?? []) battle.addPillar(pillar, PILLAR_RADIUS)
    const heroes = new Team("Héros")
    const monsters = new Team("Monstres")
    const { shape: drawn } = arena
    const heroStarts = drawn ? drawn.starts(true, HEROES.length) : partyStarts(HEROES.length)
    const monsterStarts = drawn
        ? drawn.starts(false, MONSTERS.length)
        : MONSTERS.map((_, index) => monsterStart(index))
    HEROES.forEach((kit, index) => {
        const unit = battle.add({ ...heroSpec(heroOf(kit), heroes, heroStarts[index], Vector2.UP), controller: "bot" })
        battle.refill(unit)
    })
    MONSTERS.forEach((monster, index) => {
        const foe = foeOf(monster, `${monster.name} ${index + 1}`, 1)
        battle.add({ ...heroSpec(foe, monsters, monsterStarts[index], Vector2.DOWN), controller: "bot" })
    })
    return battle
}

/** How long a call takes, in milliseconds. */
function timed(call: () => void): number {
    const start = performance.now()
    call()
    return performance.now() - start
}

function median(times: readonly number[]): number {
    const sorted = [...times].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length / 2)] ?? 0
}

/**
 * What takes one more time of a measure in a place, in milliseconds, from the number of the repetition.
 * That of a decision is the mean one of every unit of a battle deciding in turn: which unit decides
 * weighs far more than where, so all of them do, everywhere.
 */
function samplerOf(measure: Measure, place: Place): (repetition: number) => number {
    if(measure === "clone"){
        const battle = battleIn(place, 1)
        return () => timed(() => { battle.clone() })
    }
    if(measure === "path"){
        const battle = battleIn(place, 1)
        const walker = battle.units.find(unit => unit.team.name === "Héros")!
        const target = battle.units.filter(unit => unit.team.name === "Monstres").at(-1)!
        return () => timed(() => { pathTo(battle, walker, walker.position, target) })
    }
    if(measure === "decision"){
        return repetition => {
            const battle = battleIn(place, repetition + 1)
            battle.startRound()
            const planners = [...battle.initiative]
            const total = timed(() => {
                for(const unit of planners) askAi(battle, unit, BEST_AI(new Rng(repetition + 1)))
            })
            return total / planners.length
        }
    }
    let battle = battleIn(place, 1)
    return repetition => {
        if(battle.phase === "over" || battle.round >= ROUNDS_A_BATTLE) battle = battleIn(place, repetition + 1)
        const current = battle
        return timed(() => {
            current.startRound()
            const planners = [...current.initiative]
            const plans = planners.map(unit => new DeckAi().decide(unit).chain)
            planners.forEach((unit, index) => current.commit(unit, plans[index]))
            current.endPreparation()
            current.playRound()
        })
    }
}

/**
 * Measure what a battle costs in each place against the squares, empty and with pillars, on this thread,
 * each measure printed as soon as taken. The places take turns at each repetition, after a turn that does
 * not count, so a slower moment of the machine weighs on all of them alike.
 */
export function benchArena(print: (line: string) => void): void {
    print(`${"mesure".padEnd(11)}${"lieu".padEnd(22)}médiane (ms)   / 9x9 vide   / 9x9 piliers`)
    for(const { name: measure, repetitions } of MEASURES){
        const samplers = PLACES.map(place => samplerOf(measure, place))
        for(const sample of samplers) sample(0)
        const times = PLACES.map((): number[] => [])
        for(let repetition = 0; repetition < repetitions; repetition++){
            samplers.forEach((sample, index) => times[index].push(sample(repetition)))
        }
        const medians = times.map(median)
        PLACES.forEach((place, index) => {
            const ratios = [0, 1].map(square => `×${(medians[index] / medians[square]).toFixed(2)}`.padStart(13))
            print(`${measure.padEnd(11)}${place.name.padEnd(22)}${medians[index].toFixed(3).padStart(12)}${ratios.join("")}`)
        })
    }
}
