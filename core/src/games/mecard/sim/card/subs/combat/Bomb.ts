import type { Text } from "../../../../../../semantic"
import type { Vector2 } from "../../../base/Vector2"
import { HAZARD_COLOR, NOTE_COLOR } from "../../../battle/previewColors"
import { counted } from "../../../battle/words"
import type { Action, Pose } from "../../../battle/Action"
import type { Battle } from "../../../battle/Battle"
import type { Unit } from "../../../battle/Unit"
import { BEAR_TRAP_DAMAGE, BEAR_TRAP_RADIUS, BEAR_TRAP_ROUNDS, placeBearTrap } from "../../../hazard/subs/BearTrap"
import { placeBomb } from "../../../hazard/subs/Bomb"
import { placeFlashBomb } from "../../../hazard/subs/FlashBomb"
import { MINE_ROUNDS, placeMine } from "../../../hazard/subs/Mine"
import { BLAST_RADIUS, BOMB_DAMAGE, FLASH_RADIUS } from "../body/BodyCards"

import { ActionCard } from "../ActionCard"
import { flight } from "../tools/playing"
import { Rarity } from "../../Rarity"
import { DISTANCE, PORTEE, UNIT } from "../../../base/keywords"
import { STUNNED } from "../../../status/subs/Stunned"
import { DamageType } from "../../../battle/DamageType"
import * as Areas from "../../../battle/area/Areas"
import * as Previews from "../../../battle/preview/Previews"
import { HIDDEN } from "../../../battle/mecanic/visibility/keyword"

/** How far ahead the bombs of the catalog land, in meters, before the reach of the unit. */
const BOMB_THROW = 2

/** How far ahead the mines of the catalog land, in meters, before the reach of the unit. */
const MINE_THROW = 1

/** How long a bomb flies, in seconds. */
const THROW_TIME = 0.25

/** The radius a flying bomb is drawn with, in meters. */
const BOMB_SIZE = 0.15

/** How a bomb is left where it lands, thrown by a unit: its body, none when nothing was left. */
type Placing = (battle: Battle, owner: Unit, point: Vector2) => Unit|null

/** A bomb thrown ahead, going off at the next pass. Each bomb says what it leaves, and how far it reaches. */
export class BombCard extends ActionCard {


    constructor(
        name: string, description: Text, rarity: Rarity,

        /** How far ahead it lands, in meters, before the reach of the unit. */
        public readonly throwLength: number,

        /** How far it reaches when it goes off, in meters: what its preview shows. */
        public readonly radius: number,

        /** Leave what it leaves where it lands, thrown by a unit: its body, none when nothing was left. */
        public readonly place: Placing,
    ){
        super(name, description, rarity, BombCard.#throwing(throwLength, radius, place))
    }


    static #throwing(throwLength: number, radius: number, place: Placing): Action {
        const landing = (unit: Unit, pose: Pose): Vector2 => {
            return pose.position.plus(pose.direction.times(throwLength * unit.stats.throwRange.value))
        }
        return {
            use: function ({ battle, unit }){
                const from = unit.position
                const point = landing(unit, unit)
                if(!battle.arena.inside(point)) return
                flight(battle, THROW_TIME, share => {
                    const center = from.plus(point.minus(from).times(share))
                    return [Previews.polygon(Areas.circle(center, BOMB_SIZE), HAZARD_COLOR)]
                })
                const bomb = place(battle, unit, point)
                if(bomb) battle.events.push({ type: "status", unit, text: ["lance ", bomb] })
            },
            preview: ({ battle, unit, pose }) => {
                const point = landing(unit, pose)
                if(!battle.arena.inside(point)) return Previews.still(pose, Previews.label(point, "hors de l'arène", NOTE_COLOR))
                return Previews.still(pose, Previews.polygon(Areas.circle(point, radius), HAZARD_COLOR))
            },
        }
    }
}

export const BOMB = new BombCard("Bombe", [
    "Lance une bombe à ", BOMB_THROW, "×", PORTEE, " ", DISTANCE, " devant. Elle joue juste après toi, attend, puis explose : ",
    BOMB_DAMAGE, " ", DamageType.PHYSICAL, " à chaque ", UNIT, " à ", BLAST_RADIUS, " ", DISTANCE, " autour, toi compris.",
], Rarity.RARE, BOMB_THROW, BLAST_RADIUS, placeBomb)

export const FLASH_GRENADE = new BombCard("Grenade flash", [
    "Lance une grenade à ", BOMB_THROW, "×", PORTEE, " ", DISTANCE, " devant. Elle joue juste après toi, attend, puis chaque ", UNIT, " à ",
    FLASH_RADIUS, " ", DISTANCE, " autour gagne ", STUNNED, " ", 1, ", toi compris.",
], Rarity.RARE, BOMB_THROW, FLASH_RADIUS, placeFlashBomb)

export const MINE = new BombCard("Mine", [
    "Pose une mine à ", MINE_THROW, "×", PORTEE, " ", DISTANCE, " devant, pour ", counted(MINE_ROUNDS, "round"), ". Au premier contact, elle explose : ",
    BOMB_DAMAGE, " ", DamageType.PHYSICAL, " à chaque ", UNIT, " à ", BLAST_RADIUS, " ", DISTANCE, " autour, toi compris.",
], Rarity.RARE, MINE_THROW, BLAST_RADIUS, placeMine)

export const BEAR_TRAP = new BombCard("Piège à ours", [
    "Pose un piège à ours ", HIDDEN, " à ", MINE_THROW, "×", PORTEE, " ", DISTANCE, " devant, pour ",
    counted(BEAR_TRAP_ROUNDS, "round"), ". Au premier contact : ", BEAR_TRAP_DAMAGE, " ", DamageType.PHYSICAL, " et l'", UNIT,
    " gagne ", STUNNED, " ", 1, ".",
], Rarity.RARE, MINE_THROW, BEAR_TRAP_RADIUS, placeBearTrap)
