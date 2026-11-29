import { existsSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, test } from "vitest"
import { AMBIENT_EFFECTS } from "@game/core-src/games/mecard/ui/travel/ambient/pools"
import {
    AMBIENT_CUES, AMBIENT_VOLUME, OWN_SOUNDS, soundsOfAmbient,
} from "@game/core/mecard/ambient-sounds"

const GENERATED = join(__dirname, "../../../../../../generated_assets")

const FOLDER = "mecard/sounds/ambient_sounds"

/** The files an ambient effect is heard by, as `start`, `loop` and `end`, each none when it has none. */
function filesOf(id: string): { start?: string, loop?: string, end?: string } {
    const { start, loop, end } = soundsOfAmbient(id)
    const name = (cue: { path: string }|null): string|undefined => cue?.path.slice(FOLDER.length + 1, -".ogg".length)
    return { start: name(start), loop: name(loop), end: name(end) }
}

describe("soundsOfAmbient", () => {
    test("an id with a file by its name → it is heard as it starts", () => {
        expect(filesOf("lightning")).toEqual({ start: "lightning", loop: undefined, end: undefined })
        expect(soundsOfAmbient("lightning").start?.volume).toBe(AMBIENT_VOLUME)
    })

    test("an id with a file ending in -loop and one ending in -out → heard all along, then as it ends", () => {
        expect(filesOf("rain")).toEqual({ start: undefined, loop: "rain-loop", end: "rain-out" })
    })

    test("an id with the three files → all three, and the one with no end is its start", () => {
        expect(filesOf("cave-tremor")).toEqual({
            start: "cave-tremor", loop: "cave-tremor-loop", end: "cave-tremor-out",
        })
    })

    test("an id of a way of walking, with no sound of its own → the sounds of that way", () => {
        expect(filesOf("stroll-witch")).toEqual({ start: undefined, loop: "fallback-stroll-loop", end: undefined })
        expect(filesOf("leave-boss")).toEqual({
            start: "fallback-leave", loop: "fallback-leave-loop", end: undefined,
        })
        expect(filesOf("enter-mad-doctor")).toEqual({
            start: undefined, loop: "fallback-enter-loop", end: "fallback-enter-out",
        })
        expect(filesOf("swap-cart")).toEqual({ start: undefined, loop: "fallback-swap-loop", end: undefined })
    })

    test("a creature that crosses alone → the sounds of a traveller alone", () => {
        expect(filesOf("edge-to-edge").loop).toBe("fallback-swap-loop")
    })

    test("a party or a queue → the sounds of a group, by the way it goes", () => {
        expect(filesOf("tavern-party-in")).toEqual({
            start: undefined, loop: "fallback-group-enter-loop", end: "fallback-group-enter-out",
        })
        expect(filesOf("all-monster-party-out").loop).toBe("fallback-group-leave-loop")
        expect(filesOf("tavern-party-between").loop).toBe("fallback-group-swap-loop")
        expect(filesOf("enemy-queue-edge-to-edge").loop).toBe("fallback-group-swap-loop")
        expect(filesOf("enemy-queue-leave").loop).toBe("fallback-group-leave-loop")
    })

    test("a group that goes no way → none at all", () => {
        expect(filesOf("enemy-queue")).toEqual({ start: undefined, loop: undefined, end: undefined })
    })

    test("an id with no sound of its own and no way → none at all", () => {
        expect(filesOf("zork")).toEqual({ start: undefined, loop: undefined, end: undefined })
    })

    test("an effect of the backdrop → none at all, as it comes back all the time", () => {
        const backdrop = AMBIENT_EFFECTS.filter(effect => effect.category === "backdrop")
        expect(backdrop.length).toBeGreaterThan(5)
        const none = { start: undefined, loop: undefined, end: undefined }
        for(const effect of backdrop) expect(filesOf(effect.id), effect.id).toEqual(none)
    })

    test("every other ambient effect → a sound at least, and its files are rendered", () => {
        const others = AMBIENT_EFFECTS.filter(effect => effect.category !== "backdrop")
        expect(others.length).toBeGreaterThan(100)
        for(const effect of others){
            const { start, loop, end } = soundsOfAmbient(effect.id)
            const cues = [start, loop, end].filter(cue => cue !== null)
            expect(cues.length, effect.id).toBeGreaterThan(0)
            for(const cue of cues) expect(existsSync(join(GENERATED, cue.path)), cue.path).toBe(true)
        }
    })

    test("the ids of the ambient effects → each one is different", () => {
        const ids = AMBIENT_EFFECTS.map(effect => effect.id)
        expect(new Set(ids).size).toBe(ids.length)
    })
})

describe("OWN_SOUNDS", () => {
    test("each file → one of an ambient effect or of a way, and it is rendered", () => {
        const ids = new Set(AMBIENT_EFFECTS.map(effect => effect.id))
        for(const file of OWN_SOUNDS){
            const name = file.replace(/-(in|loop|out)$/, "")
            expect(ids.has(file) || ids.has(name) || name.startsWith("fallback-"), file).toBe(true)
            expect(existsSync(join(GENERATED, FOLDER, `${file}.ogg`)), file).toBe(true)
        }
    })

    test("no file → listed twice", () => {
        expect(new Set(OWN_SOUNDS).size).toBe(OWN_SOUNDS.length)
    })
})

describe("AMBIENT_CUES", () => {
    test("the sounds → one cue for each file, for loading them", () => {
        const paths = AMBIENT_CUES.map(cue => cue.path)
        expect(paths).toEqual(OWN_SOUNDS.map(file => `${FOLDER}/${file}.ogg`))
    })
})
