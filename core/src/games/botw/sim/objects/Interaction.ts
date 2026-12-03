import { chunkOf } from "../world/ChunkTerrain"
import type { ChunkStreamer } from "../world/ChunkStreamer"
import type { WorldDelta } from "../world/WorldDelta"
import type { ObjectInstance } from "./ObjectKind"

/** What the player may do to an object. */
export interface Action {
    /** What the prompt says, in French and in capitals, since the font of the display has no accents. */
    readonly label: string

    /** The state the object is in once it is done. */
    readonly next: string
}

/** An object the player can act on, and how. */
export interface Target {
    readonly object: ObjectInstance
    readonly action: Action
}

/** How far from an object the player can act on it, in metres. */
export const REACH = 2.5

/** What can be done to an object in a state, if anything. */
export function actionFor(object: ObjectInstance, state: string | undefined): Action | null {
    switch(object.kind.id){
        case "chest":
            return state === "open" ? null : { label: "E OUVRIR", next: "open" }
        case "campfire":
            return state === "lit"
                ? { label: "E ETEINDRE", next: "out" }
                : { label: "E ALLUMER", next: "lit" }
        default:
            return null
    }
}

/**
 * The object the player is closest to that it can act on.
 *
 * @param x - Where the player is, in metres.
 * @returns The object and the action, none when nothing is within reach.
 */
export function findTarget(streamer: ChunkStreamer, delta: WorldDelta, x: number, y: number): Target | null {
    const { cx, cy } = chunkOf(x, y)
    let best: Target | null = null
    let bestDistance = REACH
    for(let j = cy - 1; j <= cy + 1; j++){
        for(let i = cx - 1; i <= cx + 1; i++){
            const chunk = streamer.at(i, j)
            if(!chunk?.active) continue
            for(const object of chunk.objects){
                if(!object.kind.interactive) continue
                const distance = Math.hypot(object.x - x, object.y - y)
                if(distance > bestDistance) continue
                const action = actionFor(object, delta.get(object.id))
                if(!action) continue
                best = { object, action }
                bestDistance = distance
            }
        }
    }
    return best
}
