
import type { FightStage } from "./Fight"
import type { FightArena, Laying } from "./FightType"

/**
 * Fight in one of some arenas, drawn at random: the stage is moved there, none moved when none is given, the
 * plain square staying.
 */
export function chooseArena(stage: FightStage, arenas: readonly FightArena[] = []): void {
    const arena = arenas.length > 1 ? stage.rng.pick(arenas) : arenas[0]
    if(arena) stage.arena(arena)
}

/**
 * Lay the hazards of a fight out in its arena, each exactly or where there is room closest to what it
 * wishes.
 */
export function layOut(stage: FightStage, hazards: readonly Laying[] = []): void {
    for(const each of hazards){
        if("at" in each) stage.lay(each.type, each.at, each.direction)
        else stage.layNear(each.type, each.side, each.depth, each.direction)
    }
}

