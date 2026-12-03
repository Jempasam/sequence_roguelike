import { describe, expect, test } from "vitest"
import { ALL_FLOORS } from "@game/core-src/games/mecard/sim/catalog/floors"
import type { FloorType } from "@game/core-src/games/mecard/sim/floor/Floor"
import { CASTLE_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/CastleFloor"
import { CAVE_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/CaveFloor"
import { FACTORY_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/FactoryFloor"
import { FOREST_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/ForestFloor"
import { HARBOR_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/HarborFloor"
import { HELL_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/HellFloor"
import { MINE_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/MineFloor"
import { SWAMP_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/SwampFloor"
import { TUNDRA_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/TundraFloor"
import { VOLCANO_FLOOR } from "@game/core-src/games/mecard/sim/floor/subs/VolcanoFloor"
import { TAVERN_HALT } from "@game/core-src/games/mecard/sim/halt/subs/gift/TavernHalt"
import { tagsOf } from "@game/core-src/games/mecard/ui/travel/ambient/tags"
import { isIndoors } from "@game/core/mecard/ambient-themes"
import { contextOf, effectOf, fightAt, haltAt, heroShown } from "../../../../../fixtures/ambientFixtures"
import type { Context } from "../../../../../fixtures/ambientFixtures"

/** A map of a floor holding a fight, a halt and a hero, in the open air or not as the floor goes. */
function onMap(floor: FloorType): Context {
    return contextOf([fightAt(100, 100), haltAt(TAVERN_HALT, 200, 150)], {
        floor: () => floor,
        outdoors: () => !isIndoors(floor),
        units: () => [heroShown({ x: 60 })],
    })
}

/** The floors an effect can play on among all of them. */
function playsOn(id: string): readonly FloorType[] {
    return ALL_FLOORS.filter(floor => effectOf(id).isPlayable(onMap(floor)))
}

describe("the words of the floors", () => {

    test("a floor of the game → it has words", () => {
        for(const floor of ALL_FLOORS) expect(tagsOf(floor).length, floor.name).toBeGreaterThan(0)
    })

    test("a floor → it is never temperate and cold at once", () => {
        for(const floor of ALL_FLOORS) {
            const tags = tagsOf(floor)
            expect(tags.includes("TEMPERATE") && tags.includes("COLD"), floor.name).toBe(false)
        }
    })

    test("cave, mine, factory and castle → indoors", () => {
        const indoors = ALL_FLOORS.filter(isIndoors)
        expect(indoors.map(each => each.name).sort()).toEqual(
            [CAVE_FLOOR, MINE_FLOOR, FACTORY_FLOOR, CASTLE_FLOOR].map(each => each.name).sort(),
        )
    })
})

describe("the filters of the effects", () => {

    test("a hostile floor → no bird", () => {
        for(const id of ["bird-flock", "perching-bird", "coin-magpie"]) {
            expect(effectOf(id).isPlayable(onMap(HELL_FLOOR)), id).toBe(false)
            expect(effectOf(id).isPlayable(onMap(VOLCANO_FLOOR)), id).toBe(false)
            expect(effectOf(id).isPlayable(onMap(FOREST_FLOOR)), id).toBe(true)
        }
    })

    test("a floor with a roof → no cloud", () => {
        expect(effectOf("cloud-shadow").isPlayable(onMap(CASTLE_FLOOR))).toBe(false)
        expect(effectOf("cloud-shadow").isPlayable(onMap(FACTORY_FLOOR))).toBe(false)
        expect(effectOf("cloud-shadow").isPlayable(onMap(FOREST_FLOOR))).toBe(true)
    })

    test("a floor on fire → no cloud and no star in the sky", () => {
        for(const id of ["cloud-shadow", "constellation", "comet", "shooting-star"]) {
            expect(effectOf(id).isPlayable(onMap(HELL_FLOOR)), id).toBe(false)
        }
    })

    test("rain → it falls on the temperate and humid floors, not on the fire or the cold", () => {
        const names = playsOn("rain").map(each => each.name)
        expect(names).toContain(FOREST_FLOOR.name)
        expect(names).toContain(SWAMP_FLOOR.name)
        expect(names).toContain(HARBOR_FLOOR.name)
        expect(names).not.toContain(HELL_FLOOR.name)
        expect(names).not.toContain(TUNDRA_FLOOR.name)
    })

    test("snow → it falls on the cold floor only", () => {
        expect(playsOn("snowfall")).toEqual([TUNDRA_FLOOR])
    })

    test("witches → they fly over the marsh and not over hell", () => {
        expect(playsOn("witch-flight")).toContain(SWAMP_FLOOR)
        expect(playsOn("witch-flight")).not.toContain(HELL_FLOOR)
    })

    test("bats and flies → none on a hostile floor", () => {
        for(const id of ["bats", "bat-cloud", "flies"]) {
            expect(effectOf(id).isPlayable(onMap(HELL_FLOOR)), id).toBe(false)
        }
    })
})
