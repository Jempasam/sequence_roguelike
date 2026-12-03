import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, test } from "vitest"
import { decodePng } from "@game/core-src/engine/image/decodePng"
import { ALL_ARENAS } from "@game/core-src/games/mecard/sim/catalog/arenas"
import { ARENA_STYLES, arenaStyle, picturesOf } from "@game/core-src/games/mecard/ui/look/arenaStyles"
import { ARENA_PICTURE_SIZE } from "@game/core-src/games/mecard/ui/look/arenaWarp"
import { arenaKey } from "@game/core-src/games/mecard/ui/look/visualPath"

// --- Fixture builders ---

/** The root of the repository, whatever the folder the tests are run from. */
const ROOT = join(__dirname, "../../../../../..")

/** The file of the picture of a key the game ships, written by hand or generated, none when it ships none. */
function shipped(key: string): string|null {
    const files = ["assets", "generated_assets"].map(root => join(ROOT, root, `mecard/${key}.png`))
    return files.find(file => existsSync(file)) ?? null
}

/** The sheets of blocks drawn. */
const DRAWN = readdirSync(join(ROOT, "raw_assets/mecard/arena"))
    .filter(file => file.endsWith(".pic.json"))
    .map(file => file.replace(".pic.json", ""))

/** The pictures of the sheets listed, and those of the arenas in relief. */
const SHEETS = Object.values(ARENA_STYLES).flatMap(style => style.kind === "sheet" ? [style.picture] : [])
const TILED = Object.values(ARENA_STYLES).flatMap(style => style.kind === "relief" ? picturesOf(style) : [])

// --- Tests ---

describe("the looks of the arenas the game ships", () => {
    test("each look of an arena of the catalog → one of those listed", () => {
        const looks = ALL_ARENAS.flatMap(arena => arena.look ? [arena.look.visual] : [])
        expect(looks.length).toBeGreaterThan(0)
        for(const look of looks) expect(Object.keys(ARENA_STYLES)).toContain(look)
    })

    test("each sheet drawn → listed", () => {
        expect([...SHEETS].sort()).toEqual([...DRAWN].sort())
    })

    test("a key no look has → an error naming it", () => {
        expect(() => arenaStyle("pierre")).toThrow("pierre")
    })

    test.each(SHEETS)("the sheet %s → shipped in the cells of the picture, an even number of pixels each", look => {
        const file = shipped(arenaKey(look))
        expect(file, arenaKey(look)).not.toBeNull()
        const { width, height } = decodePng(readFileSync(file!), arenaKey(look))
        expect(width % (2 * ARENA_PICTURE_SIZE.x)).toBe(0)
        expect(height * ARENA_PICTURE_SIZE.x).toBe(width * ARENA_PICTURE_SIZE.y)
    })

    test.each(TILED)("the picture %s of an arena in relief → shipped", key => {
        expect(shipped(arenaKey(key)), arenaKey(key)).not.toBeNull()
    })
})
