import type { SaveFormat } from "../../../engine/save"

/** The key of the save of the world in the storage of the player. */
export const WORLD_SLOT_KEY = "botw-world"

/** What is kept of a game: the world is made again from its seed, so only what the player changed is. */
export interface WorldSave {
    /** The seed of the world. */
    seed: number

    /** The hour of the day, from 0 to 24. */
    hour: number

    /** Where the traveler is, in metres, and the way it faces. */
    x: number
    y: number
    yaw: number

    /** The state of each object the player changed, by its name. */
    objects: Record<string, string>
}

/** The format of the save of the world. */
export const WORLD_SAVE_FORMAT: SaveFormat<WorldSave> = {
    version: 1,
    migrations: [],
    encode: save => save,
    decode: json => {
        if(typeof json !== "object" || json === null) throw new Error("The save is not an object.")
        const record = json as Record<string, unknown>
        const objects = record.objects
        if(typeof objects !== "object" || objects === null || Array.isArray(objects)){
            throw new Error("The objects of the save are not a record.")
        }
        const states: Record<string, string> = {}
        for(const [id, state] of Object.entries(objects)){
            if(typeof state !== "string") throw new Error(`The state of ${id} is not a word.`)
            states[id] = state
        }
        return {
            seed: finite(record.seed, "seed"),
            hour: finite(record.hour, "hour"),
            x: finite(record.x, "x"),
            y: finite(record.y, "y"),
            yaw: finite(record.yaw, "yaw"),
            objects: states,
        }
    },
}

function finite(value: unknown, name: string): number {
    if(typeof value !== "number" || !Number.isFinite(value)) throw new Error(`The ${name} of the save is not a number.`)
    return value
}
