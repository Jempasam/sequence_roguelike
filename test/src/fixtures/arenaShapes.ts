import { ArenaShape } from "@game/core-src/games/mecard/sim/arena/ArenaShape"
import type { SavedLoop } from "@game/core-src/games/mecard/sim/arena/ArenaShape"
import { templateShape } from "@game/core-src/games/mecard/sim/arena/templateShape"
import { Vector2 } from "@game/core-src/games/mecard/sim/base/Vector2"
import { visual } from "@game/core-src/games/mecard/sim/base/Visual"
import type { FightArena } from "@game/core-src/games/mecard/sim/fight/FightType"

// The shaped arenas of the fights, drawn a meter a cell (see templateShape for what each cell is), or point
// by point in meters (see ArenaShape).

/** The picture the shaped arenas share: stone slabs and blocks. */
const STONE = visual("navire")

/** A loop through points `[x, y]`, or `[x, y, centerX, centerY]` for one an arc reaches. */
function through(...points: number[][]): SavedLoop {
    return { points }
}

/** A round loop. */
function disc(x: number, y: number, radius: number): SavedLoop {
    return { circle: [x, y, radius] }
}

/** The deck of a galleon, pointed at the bow in the north, rounded at the stern, two masts and the sea around. */
export const GALLEON_DECK: FightArena = {
    look: visual("navire"),
    shape: templateShape([
        "######/M\\######",
        "#####/MMM\\#####",
        "####/MMMMM\\####",
        "###/MMMMMMM\\###",
        "##/MMMMMMMMM\\##",
        "#/MMMMMMMMMMM\\#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#MMMMMMMMMMMMM#",
        "#(MMMMMMMMMMM)#",
    ], [
        { center: new Vector2(6.5, 9), radius: 0.6 },
        { center: new Vector2(6.5, 14), radius: 0.6 },
    ]),
}

/** An open yard with cut and rounded corners, around a round pillar, with four corners of walls. */
export const COURTYARD_ARENA: FightArena = {
    look: STONE,
    shape: templateShape([
        "/MMMMMMMMMMMMM\\",
        "MMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMM",
        "MMM##MMMMM##MMM",
        "MMM#MMMMMMM#MMM",
        "MMMMMMMMMMMMMMM",
        "MMM#MMMMMMM#MMM",
        "MMM##MMMMM##MMM",
        "MMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMM",
        "(MMMMMMMMMMMMM)",
    ], [{ center: new Vector2(7.5, 6.5), radius: 1.2 }]),
}

/** A hall in the north and a gallery going south of it, with an alcove on its side. */
export const GALLERY_ARENA: FightArena = {
    look: STONE,
    shape: templateShape([
        "MMMMMMMMMMMMM",
        "MMMMMMMMMMMMM",
        "MMMMMMMMMMMMM",
        "MMM##MMM##MMM",
        "MMMMMMMMMMMMM",
        "MMMMMMMMMMMMM",
        "MMMMMMMMMMMMM",
        "MMMMMMMMMMMMM",
        "####MMMMM####",
        "####MMMMM####",
        "####MMMMM####",
        "####MMMMM####",
        "#MMMMMMMM####",
        "#MMMMMMMM####",
        "#MMMMMMMM####",
        "####MMMMM####",
        "####MMMMM####",
        "####MMMMM####",
        "####MMMMM####",
        "####MMMMM####",
    ]),
}

/** A building in the middle of a yard, open by two wide doorways and two narrow ones. */
export const POWDER_STORE_ARENA: FightArena = {
    look: STONE,
    shape: templateShape([
        "MMMMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMMMM",
        "MM#####MMM#####MM",
        "MM#MMMMMMMMMMM#MM",
        "MM#MMMMMMMMMMM#MM",
        "MMMMMMMM#MMMMMMMM",
        "MM#MMMMMMMMMMM#MM",
        "MM#####MMM#####MM",
        "MMMMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMMMM",
        "MMMMMMMMMMMMMMMMM",
    ]),
}

/** A round crater around a lake, pierced by discs of all sizes, close to each other and to the rim. */
export const CRATER_ARENA: FightArena = {
    look: STONE,
    shape: ArenaShape.load({
        outline: disc(8, 8, 8),
        holes: [
            disc(8, 8, 2.5),
            disc(3.5, 8, 1),
            disc(12.5, 8, 0.6),
            disc(14.6, 8, 0.8),
            disc(4.5, 3.8, 0.2),
            disc(11.5, 12.5, 0.35),
            disc(5, 12, 0.8),
            disc(6.5, 12.6, 0.5),
        ],
    }),
}

/** A star of eight sharp points around a diamond and two arrowheads. */
export const STAR_ARENA: FightArena = {
    look: STONE,
    shape: ArenaShape.load({
        outline: through(
            [18, 9], [14.1, 11.1], [15.4, 15.4], [11.1, 14.1], [9, 18], [6.9, 14.1], [2.6, 15.4],
            [3.9, 11.1], [0, 9], [3.9, 6.9], [2.6, 2.6], [6.9, 3.9], [9, 0], [11.1, 3.9], [15.4, 2.6],
            [14.1, 6.9],
        ),
        holes: [
            through([9, 7.5], [10, 9], [9, 10.5], [8, 9]),
            through([5, 8.5], [7.5, 9], [5, 9.5]),
            through([13, 8.5], [13, 9.5], [10.5, 9]),
        ],
    }),
}

/**
 * A crypt of walls thinner than a meter: spikes, stairs of half meters, niches, slits between walls and a
 * corridor a meter wide.
 */
export const CRYPT_ARENA: FightArena = {
    look: STONE,
    shape: ArenaShape.load({
        outline: through(
            [0, 0], [5, 0], [5, 3], [5.25, 3], [5.25, 0], [12, 0], [12, 1], [12.5, 1], [12.5, 1.5],
            [13, 1.5], [13, 2], [13.5, 2], [13.5, 2.5], [14, 2.5], [14, 3], [17, 3], [17, 6], [19, 6],
            [19, 7], [17, 7], [17, 15], [11, 15], [10, 11], [9.5, 15], [0, 15], [0, 10], [0.5, 10],
            [0.5, 9], [0, 9],
        ),
        holes: [
            through([2, 5], [7, 5], [7, 5.25], [2, 5.25]),
            through([8, 3], [8.25, 3], [8.25, 8], [8, 8]),
            through([11, 5], [15, 5], [15, 9], [14.5, 9], [14.5, 5.5], [11, 5.5]),
            through([4, 8], [4.3, 8], [4.3, 8.3], [4, 8.3]),
            through([2, 11], [6, 11], [6, 11.5], [2, 11.5]),
            through([2, 12], [6, 12], [6, 12.5], [2, 12.5]),
            through([15.5, 11], [16.5, 11], [16.5, 12], [15.5, 12]),
        ],
    }),
}

/**
 * A clearing of curves: rounded and hollowed sides, a point between two arcs, a rippled edge, a pond shaped
 * as a lens and a thin crescent.
 */
export const CLEARING_ARENA: FightArena = {
    look: STONE,
    shape: ArenaShape.load({
        outline: through(
            [4, 0, 4, 4], [14, 0], [18, 4, 14, 4], [18, 6], [18, 12, 22, 9], [18, 13], [15, 16, 15, 13],
            [12, 15.5], [9, 16], [6, 14.5], [3, 16], [0, 13, 3, 13], [0, 10], [3, 7, 0, 7], [0, 4, 3, 4],
        ),
        holes: [
            through([11, 8, 9, 10], [7, 8, 9, 6]),
            through([15, 12, 13, 11.5], [11, 12, 13, 10]),
            disc(4.5, 11, 0.5),
        ],
    }),
}

/** Every arena of the catalog. */
export const ALL_ARENAS: readonly FightArena[] = [
    GALLEON_DECK, COURTYARD_ARENA, GALLERY_ARENA, POWDER_STORE_ARENA, CRATER_ARENA, STAR_ARENA, CRYPT_ARENA,
    CLEARING_ARENA,
]
