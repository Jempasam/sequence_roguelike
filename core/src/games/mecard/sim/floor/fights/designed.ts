import type { Rng } from "../../base/Rng"
import type { Visual } from "../../base/Visual"
import type { Text } from "../../../../../semantic"
import { Vector2 } from "../../base/Vector2"
import type { Kit } from "../../catalog/kits"
import type { Monster } from "../../catalog/monsters"
import { GHOST_AMBUSH, GHOST_FIGHT, isGhostFight } from "../../fight/GhostFightType"
import { KitFightType } from "../../fight/KitFightType"
import type { FightStage, MonsterPose } from "../../fight/Fight"
import type { FightCategory } from "../../fight/FightCategory"
import { AMBUSH, BATTLE } from "../../fight/fights"
import { monstersOf } from "../../fight/monstersOf"
import { chooseArena, layOut } from "../../fight/layout"
import { fightType, NO_FIGHT_CONTEXT } from "../../fight/FightType"
import type { FightArena, FightContext, FightType, Laying } from "../../fight/FightType"
import type { HazardType } from "../../hazard/HazardType"

/** A fight of a floor, and the layers of the map it may be laid in. */
export interface Laid {
    readonly type: FightType

    /** The first layer it may be laid in. */
    readonly from: number

    /** The last layer it may be laid in. */
    readonly to: number
}

/** What a fight thought for a floor is made of. */
export interface Design {
    readonly category: FightCategory

    /** Its name, from which its id is made too: it tells what the fight holds. */
    readonly name: string
    readonly description: Text

    /** The first and the last layer of the map it may be laid in. */
    readonly layers: readonly [from: number, to: number]

    /** The arenas it may be fought in, one of them drawn at random: none for the plain square. */
    readonly arenas?: readonly FightArena[]

    /** The hazards laid out in its arena: none by default. */
    readonly hazards?: readonly Laying[]

    /**
     * May a monster more join the battle now and then? Yes by default for a {@link BATTLE}, never for the
     * others: a
     * fight where every monster counts says no.
     */
    readonly reinforced?: boolean

    /**
     * Stand its monsters: with {@link put} where the ground finds them room, with {@link stand} in exact
     * cells.
     */
    populate(stage: FightStage): void
}

/** How likely a battle is reinforced, when its design allows it. */
const REINFORCEMENT_CHANCE = 0.3

/**
 * The picture of a fight: the sprite of its sturdiest monster, the first of them when several are as sturdy.
 */
function pictureOf(design: Design): Visual {
    const monsters = monstersOf(design, design.layers[0])
    const lead = monsters.reduce((best, each) => each.hearts > best.hearts ? each : best)
    return lead.sprite
}

/**
 * A fight of a floor, thought apart: its monsters stand where its design says, its picture is one of them.
 */
export function designed(design: Design): Laid {
    const { category, name, description, layers, arenas, hazards, populate } = design
    const reinforced = design.reinforced ?? category === BATTLE
    const id = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")
    const icon = pictureOf(design)
    const type = fightType({
        id, name, description, icon, category, hazards,
        populate: stage => {
            chooseArena(stage, arenas)
            const placed: Monster[] = []
            const add = (monster: Monster, pose?: MonsterPose): void => {
                placed.push(monster)
                stage.add(monster, pose)
            }
            const watched: FightStage = Object.create(stage, { add: { value: add } })
            populate(watched)
            if(reinforced && placed.length > 0 && stage.rng.chance(REINFORCEMENT_CHANCE)){
                const weakest = placed.reduce((least, each) => each.hearts < least.hearts ? each : least)
                stage.add(weakest, { rank: "back", side: stage.rng.next() })
            }
            layOut(stage, hazards)
        },
    })
    return { type, from: layers[0], to: layers[1] }
}

/** What a fight of a floor against kits is made of. */
export interface KitsDesign {
    readonly category: FightCategory

    /** Its name, from which its id is made too: it tells who attacks. */
    readonly name: string
    readonly description: Text

    /** The first and the last layer of the map it may be laid in. */
    readonly layers: readonly [from: number, to: number]

    /** The arenas it may be fought in, one of them drawn at random: none for the plain square. */
    readonly arenas?: readonly FightArena[]

    /** The hazards laid out in its arena: none by default. */
    readonly hazards?: readonly Laying[]

    /** The kits the party fights, the picture of the fight being the sprite of the first. */
    readonly kits: readonly Kit[]
}

/** A fight of a floor against kits, thought apart: its picture is the sprite of its first kit. */
export function designedKits(design: KitsDesign): Laid {
    const { category, name, description, layers, arenas, hazards, kits } = design
    const id = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")
    const icon = kits[0].sprite
    const type = new KitFightType({ id, name, description, icon, category, arenas, hazards, kits })
    return { type, from: layers[0], to: layers[1] }
}

/**
 * Stand a monster in its half of the arena where the ground finds it room, as close as it can to what is
 * wished:
 * the column from the left, 0 to 6, and the row from the top, 0 behind and 1 in front, facing the party.
 */
export function put(stage: FightStage, monster: Monster, column: number, row: number): void {
    stage.add(monster, { rank: row === 0 ? "back" : "front", side: column / 6 })
}

/**
 * Lay a hazard in the middle of the arena where the ground finds it room, as close as it can to what is
 * wished: the column from the left, 0 to 6, and the row from the top, 2 to 4, a half of either between two
 * spots, facing a direction, its own by default.
 */
export function lay(type: HazardType, column: number, row: number, direction?: Vector2): Laying {
    return { type, side: column / 6, depth: (row - 2) / 2, direction }
}

/** The middle of a cell of a shaped arena, the column from the left and the row from the top, from 0. */
function cellMiddle(column: number, row: number): Vector2 {
    return new Vector2(column + 0.5, row + 0.5)
}

/**
 * Stand a monster in a cell of the floor of the arena of its fight: the column from the left and the row
 * from the top, from 0, the margin of walls left out.
 */
export function stand(stage: FightStage, monster: Monster, column: number, row: number): void {
    stage.add(monster, { position: cellMiddle(column, row) })
}

/** Lay a hazard exactly in a cell of the floor of the arena of a fight, counted as {@link stand} does. */
export function layAt(type: HazardType, column: number, row: number, direction?: Vector2): Laying {
    return { type, at: cellMiddle(column, row), direction }
}

/** The fights every floor may lay, besides its own: the ghosts, after the first elites. */
const EVERYWHERE: readonly Laid[] = [
    { type: GHOST_FIGHT, from: 4, to: 9 },
    { type: GHOST_AMBUSH, from: 4, to: 9 },
]

/** How likely the ghosts are, when they may be laid, against all the other fights of the category together. */
const GHOST_CHANCE = 0.5

/**
 * The fight of a category a floor lays in a layer, one of those that may lie there, as likely as each other,
 * but for the ghosts: when they may lie there, they are as likely as all the others together.
 *
 * @throws {@link Error} When the floor has none for the category and the layer.
 */
export function laidIn(
    fights: readonly Laid[], category: FightCategory, layer: number, rng: Rng, context: FightContext = NO_FIGHT_CONTEXT,
): FightType {
    // The depth of the place: the party stands on the first of the layers at the depth it came in with.
    const here = { ...context, depth: context.depth + layer }
    const fitting = [...fights, ...EVERYWHERE].filter(each => {
        return each.from <= layer && layer <= each.to && fightsAs(each.type, category) && (each.type.available?.(here) ?? true)
    })
    const ghosts = fitting.filter(each => isGhostFight(each.type))
    const others = fitting.filter(each => !isGhostFight(each.type))
    const chosen = ghosts.length > 0 && others.length > 0
        ? rng.chance(GHOST_CHANCE) ? ghosts[0] : rng.pick(others)
        : rng.pick(fitting)
    if(!chosen) throw new Error(`The floor has no fight of category "${category.id}" for layer ${layer}.`)
    return chosen.type instanceof KitFightType && category === AMBUSH ? chosen.type.ambush : chosen.type
}

/** May a fight be fought as a category says: its own, or the ambush for any fight against kits? */
function fightsAs(type: FightType, category: FightCategory): boolean {
    return type.category === category || category === AMBUSH && type instanceof KitFightType
}
