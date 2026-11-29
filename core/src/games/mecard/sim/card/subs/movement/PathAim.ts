import type { Text } from "../../../../../../semantic"
import type { Vector2 } from "../../../base/Vector2"
import { pathTo } from "../../../battle/pathfinding"
import { MOVE_COLOR, MOVE_WIDTH, NOTE_COLOR } from "../../../battle/previewColors"
import type { Action } from "../../../battle/Action"
import type { PreviewContext } from "../../../battle/preview/PreviewContext"
import { ActionCard } from "../ActionCard"
import { hold, WORD_TIME } from "../tools/playing"
import { TURN } from "../../../battle/mecanic/turn/keyword"
import * as Turn from "../../../battle/mecanic/turn"
import { Rarity } from "../../Rarity"
import * as Previews from "../../../battle/preview/Previews"
import * as Walk from "../../../battle/mecanic/walk"
import { AGILITE, DISTANCE } from "../../../base/keywords"
import { reflected } from "../tools/reflection"
import { STEP_LENGTH } from "./Step"

/** How far from what stopped it a body may stand, in meters: a stride of a move. */
const STOP_SLACK = 0.06

/** How far a way along a surface has to be open to be taken, in meters. */
const OPEN_REACH = 0.2

/** How little a facing may lean along a surface and still face it square. */
const SQUARE_LEAN = 0.001

/**
 * What a way to an enemy goes through from a pose, none when there is no enemy.
 *
 * @param turns - The most points wanted of the way, all of them by default.
 */
function wayOf({ battle, unit, pose }: PreviewContext, turns = Infinity): readonly Vector2[]|null {
    const target = battle.nearestEnemy(unit, Infinity, pose.position)
    if(!target) return null
    const path = pathTo(battle, unit, pose.position, target, turns)
    return path.length > 0 ? path : [target.position]
}

/**
 * Which way goes along what stands ahead of a pose, within a step: the side of its surface the pose leans
 * toward, the right one when it faces it square; the other side when that one is shut, the way back when both
 * are. None when nothing stands that near.
 */
function alongOf({ battle, unit, pose }: PreviewContext): Vector2|null {
    const reach = STEP_LENGTH * unit.stats.move.value
    const { position, direction } = pose
    const ahead = Walk.spot(battle, unit, position, direction, reach)
    if(ahead.distance >= reach - Walk.TRAVEL_SLACK) return null
    const bounce = reflected(battle, ahead.to, direction, unit.radius, STOP_SLACK, ahead.obstacle)
    // A SURFACE THAT CANNOT BE TOLD IS TAKEN AS FACED SQUARE //
    const normal = bounce?.minus(direction).normalized ?? direction.opposite
    const side = normal.right
    const lean = side.dot(direction)
    const keeps = Math.abs(lean) > SQUARE_LEAN ? lean > 0 : side.dot(direction.right) > 0
    const preferred = keeps ? side : side.opposite
    const isOpen = (way: Vector2): boolean => {
        return Walk.spot(battle, unit, ahead.to, way, OPEN_REACH).distance >= OPEN_REACH - Walk.TRAVEL_SLACK
    }
    return [preferred, preferred.opposite, direction.opposite].find(isOpen) ?? null
}

/**
 * A turn toward the way to the closest enemy, around what stands between: where to go to come closer, not
 * where the enemy is. With no enemy to aim at, a turn along what stands ahead, to go around it.
 */
export class PathAimCard extends ActionCard {


    constructor(name: string, description: Text, rarity: Rarity){
        super(name, description, rarity, PathAimCard.#aiming())
    }


    static #aiming(): Action {
        return {
            use: function (ctx){
                const { battle, unit } = ctx
                const way = wayOf({ battle, unit, pose: unit }, 1)
                if(way){
                    Turn.turnToward(ctx, way[0].minus(unit.position).normalized ?? unit.direction)
                    return
                }
                const along = alongOf({ battle, unit, pose: unit })
                if(along){
                    Turn.turnToward(ctx, along)
                    return
                }
                battle.events.push({ type: "skipped", unit, reason: "personne à viser" })
                hold(battle, WORD_TIME, [Previews.label(unit.position, "personne à viser", NOTE_COLOR)])
            },
            preview: ctx => {
                const { battle, unit, pose } = ctx
                const way = wayOf(ctx)
                if(way){
                    const direction = way[0].minus(pose.position).normalized ?? pose.direction
                    const walked = Previews.arrow([pose.position, ...way], MOVE_WIDTH, MOVE_COLOR)
                    return Previews.still({ ...pose, direction }, walked)
                }
                const along = alongOf(ctx)
                if(!along) return Previews.still(pose, Previews.label(pose.position, "personne à viser", NOTE_COLOR))
                const reach = STEP_LENGTH * unit.stats.move.value
                const { to } = Walk.spot(battle, unit, pose.position, along, reach)
                const walked = Previews.arrow([pose.position, to], MOVE_WIDTH, MOVE_COLOR)
                return Previews.still({ ...pose, direction: along }, walked)
            },
        }
    }
}

export const PATH_AIM = new PathAimCard("Chemin", [
    TURN.as("Se tourne"), " vers le chemin qui mène à l'ennemi le plus proche, en contournant les obstacles. ",
    "Sans ennemi en vue, face à un obstacle à moins de ", STEP_LENGTH, "×", AGILITE, " ", DISTANCE, ", ",
    TURN.as("se tourne"), " pour le longer, du côté vers lequel tu penches.",
], Rarity.COMMON)
