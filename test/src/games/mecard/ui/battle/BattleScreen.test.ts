import { describe, expect, test } from "vitest"
import { CardChain } from "@game/core-src/games/mecard/sim/card/CardChain"
import type { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import { fightTypeById } from "@game/core-src/games/mecard/sim/catalog/fightTypes"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import { ALL_BATTLE_LOCKS, BattleScreen, NO_BATTLE_LOCKS } from "@game/core/mecard/battle-screen"
import type { BattleLocks, BattleScreenOptions } from "@game/core/mecard/battle-screen"
import { DEFAULT_LOOK } from "@game/core/mecard/sprite-look"
import type { Painter } from "@game/core-src/engine/gpu/Painter"
import { BUBBLE } from "@game/core-src/games/mecard/sim/status/subs/BubbleStatuses"
import { sideWidth } from "@game/core-src/games/mecard/ui/hud/BattleGrid"
import { StatusProcessList } from "@game/core-src/games/mecard/ui/hud/StatusProcessList"

import { uiSetup } from "../../../../fixtures/uiFixtures"
import { settled } from "./replay"
import { startedRun } from "../../../../fixtures/startedRun"

// --- Fixture builders ---

/** Units with no pictures. */
const NO_SPRITES = {
    of: () => null,
    look: () => DEFAULT_LOOK,
    thing: () => null,
    eye: () => null,
    cardBack: () => null,
    whenLoaded: () => {},
} as unknown as BattleScreenOptions["sprites"]

/** The GPU of the textures the screen makes for itself, as the veil of the fog. */
const WORLD_GPU = uiSetup().gpu

/** A world nothing is looked at in. */
const NO_WORLD = new Proxy({}, {
    get: (_, name) => name === "gpu" ? WORLD_GPU : () => {},
}) as unknown as Painter

/** A screen on the first fight of a run, its battles over told. */
function shown(locks: BattleLocks = NO_BATTLE_LOCKS, width = 620, height = 348) {
    const setup = uiSetup({}, width, height)
    const battle = startedRun(3).newBattle()
    const over: Battle[] = []
    let readies = 0
    const screen = new BattleScreen(setup.ui, battle, {
        theme: setup.theme, sprites: NO_SPRITES, locks,
        toWorld: (x, y) => [x, y], toUi: (x, y) => [x, y],
        depth: () => 1,
        over: done => over.push(done),
        ready: () => readies++,
        report: text => {
            throw new Error(text)
        },
    })
    return { setup, battle, screen, over, readies: () => readies }
}

/** Show everything told, until nothing plays anymore. */
async function played({ screen }: { screen: BattleScreen }): Promise<void> {
    await settled()
    for(let skips = 0; skips < 10 && screen.mode === "playing"; skips++){
        screen.catchUp()
        await settled()
    }
}

/** Let the screen lay its arena out, then fit it. */
function laidOut({ setup, screen }: ReturnType<typeof shown>): void {
    for(let frame = 0; frame < 2; frame++){
        screen.frame(setup.frame(), NO_WORLD, 1 / 60)
        setup.ui.render()
    }
}

/** The units of the players in a battle. */
function playersOf(battle: Battle): Unit[] {
    return battle.initiative.filter(unit => unit.controller === "player")
}

// --- Tests ---

describe("what a battle screen tells it shows", () => {

    test("not laid out yet → the battle, but no settled arena", () => {
        const { battle, screen } = shown()
        expect(screen.shownBattle).toBe(battle)
        expect(screen.arenaSettled).toBe(false)
        expect(screen.terrain).toBeNull()
        expect(screen.shownUnits).toEqual([])
    })

    test("the arena laid out → its ground in the interface, its units standing on it", async() => {
        const game = shown()
        await played(game)
        laidOut(game)
        const { screen, setup } = game
        const terrain = screen.terrain!
        expect(screen.arenaSettled).toBe(true)
        expect(terrain.width).toBeGreaterThan(0)
        expect(terrain.x + terrain.width).toBeLessThanOrEqual(setup.ui.width)
        expect(screen.shownUnits.length).toBeGreaterThan(0)
        for(const { position } of screen.shownUnits){
            expect(position.x).toBeGreaterThanOrEqual(terrain.x)
            expect(position.x).toBeLessThanOrEqual(terrain.x + terrain.width)
            expect(position.y).toBeGreaterThanOrEqual(terrain.y)
            expect(position.y).toBeLessThanOrEqual(terrain.y + terrain.height)
        }
    })

    test("a plain arena on an interface of 480 by 270 → 24 pixels a meter", async() => {
        const game = shown(NO_BATTLE_LOCKS, 480, 270)
        await played(game)
        laidOut(game)
        expect(game.screen.meter).toBe(24)
    })

    test("a click under the steps of the round → the round is launched", async() => {
        const game = shown(NO_BATTLE_LOCKS, 480, 270)
        await played(game)
        const { battle, screen, setup } = game
        // Past the while its button stays disabled after it changed.
        screen.frame(setup.frame(), NO_WORLD, 2)
        setup.ui.render()
        const spot = { x: 240, y: 27 }
        setup.port.send({ type: "pointer-move", ...spot })
        setup.port.send({ type: "pointer-down", button: 0, ...spot }, { type: "pointer-up", button: 0, ...spot })
        laidOut(game)
        expect(battle.phase).not.toBe("preparation")
    })

    test("the unit selected bearing a status → listed on the view, between the columns of panels", async() => {
        const game = shown(NO_BATTLE_LOCKS, 480, 270)
        await played(game)
        const { battle, screen, setup } = game
        battle.applyStatus(screen.active!, BUBBLE, 1)
        screen.scene.resync(battle)
        screen.refresh()
        laidOut(game)
        const listed = setup.ui.layer("battle-controls").content.children
        const list = listed.find(child => child instanceof StatusProcessList)!
        expect(list.bounds.x).toBeGreaterThan(sideWidth(480))
        expect(list.bounds.y + list.bounds.height).toBeLessThan(270)
    })

    test("a click on a panel → it never reaches the arena", async() => {
        const game = shown()
        await played(game)
        laidOut(game)
        const { screen, setup } = game
        const before = screen.terrain!
        const from = { x: 12, y: 60 }
        const there = { x: 200, y: 60 }
        setup.port.send(
            { type: "pointer-down", button: 0, ...from }, { type: "pointer-move", ...there },
            { type: "pointer-up", button: 0, ...there },
        )
        laidOut(game)
        expect(screen.terrain).toEqual(before)
    })

    test("the screen hidden → no battle", async() => {
        const game = shown()
        await played(game)
        laidOut(game)
        game.screen.visible = false
        expect(game.screen.shownBattle).toBeNull()
        expect(game.screen.arenaSettled).toBe(false)
    })
})

describe("a battle screen on an arena larger than the plain square", () => {

    /**
     * The screen of a first battle given the gallery of the mine, with no fog, zoomed one level closer
     * than it is shown at, so its two ends do not show together: a hero at its south end, a monster at its
     * north one.
     */
    async function onGallery() {
        const game = shown()
        await played(game)
        const gallery = fightTypeById("la-galerie-profonde")
        const { battle } = gallery.create(startedRun(3), { layer: 3, across: 0.5 })
        battle.fog = false
        game.screen.engine = battle
        await played(game)
        const { setup, screen } = game
        /** Draw frames enough for the view to reach what it goes after. */
        const frames = (): void => {
            for(let frame = 0; frame < 40; frame++){
                screen.frame(setup.frame(), NO_WORLD, 1 / 20)
                setup.ui.render()
            }
        }
        frames()
        const first = screen.meter
        const terrain = screen.terrain!
        // Between the columns of panels, which take the pointer where they lie.
        const spot = { x: setup.ui.width / 2, y: terrain.y + terrain.height / 2 }
        setup.port.send({ type: "pointer-move", ...spot }, { type: "wheel", dx: 0, dy: -2 })
        frames()
        const hero = battle.units.find(unit => unit.controller === "player")!
        const monster = battle.units.find(unit => unit.team !== hero.team && unit.targetable)!
        const shows = (unit: Unit): boolean => screen.anchors.unitPosition(unit) !== null
        return { ...game, battle, frames, first, spot, hero, monster, shows }
    }

    test("another battle given → its whole arena is laid out, at a whole scale of the sprites", async() => {
        const { screen, first } = await onGallery()
        expect(first % 12).toBe(0)
        expect(screen.terrain!.height).toBeGreaterThan(9 * 12)
    })

    test("a unit selected out of the view → the view goes to it", async() => {
        const { screen, frames, hero, monster, shows } = await onGallery()
        screen.active = monster
        frames()
        expect(shows(monster)).toBe(true)
        expect(shows(hero)).toBe(false)
        screen.active = hero
        frames()
        expect(shows(hero)).toBe(true)
    })

    test("the view dragged away → it stays there, until another unit is selected", async() => {
        const { setup, screen, frames, spot, hero, monster, shows } = await onGallery()
        screen.active = hero
        frames()
        const there = { x: spot.x, y: spot.y + 600 }
        setup.port.send(
            { type: "pointer-down", button: 0, ...spot }, { type: "pointer-move", ...there },
            { type: "pointer-up", button: 0, ...there },
        )
        frames()
        expect(shows(hero)).toBe(false)
        screen.active = monster
        frames()
        expect(shows(monster)).toBe(true)
    })
})

describe("BattleScreen", () => {
    test("nothing locked → it starts the first round, a draft for each unit of the players", async() => {
        const game = shown()
        await played(game)
        const { battle, screen } = game
        expect(battle.phase).toBe("preparation")
        expect(screen.mode).toBe("planning")
        expect([...screen.drafts.keys()]).toEqual(playersOf(battle))
    })

    test("a unit locked → no draft for it, the others planned", async() => {
        const locks: BattleLocks = { round: "launch", isLocked: unit => unit.name === "Guerrier" }
        const game = shown(locks)
        await played(game)
        const { battle, screen } = game
        const free = playersOf(battle).filter(unit => !locks.isLocked(unit))
        expect([...screen.drafts.keys()]).toEqual(free)
    })

    test("a unit locked with no chain, the round launched → held back, told why", async() => {
        const game = shown()
        await played(game)
        const { battle, screen } = game
        const [locked] = playersOf(battle)
        screen.locks = { round: "launch", isLocked: unit => unit === locked }
        screen.launch()
        expect(battle.phase).toBe("preparation")
        expect(screen.warning).not.toBe(null)
    })

    test("the round launched → played out at once, shown, then the next one opens", async() => {
        const game = shown()
        await played(game)
        const { battle, screen } = game
        screen.launch()
        expect(battle.round).toBeGreaterThanOrEqual(1)
        await settled()
        expect(screen.mode).toBe("playing")
        await played(game)
        expect(battle.round).toBe(2)
        expect(screen.mode).toBe("planning")
    })

    test("the round launched → the steps shown go from the choice to the next one", async() => {
        const game = shown()
        await played(game)
        const { screen } = game
        expect(screen.scene.step).toBe("choice")
        screen.launch()
        await settled()
        expect(["preparation", "usables", "combat"]).toContain(screen.scene.step)
        await played(game)
        expect(screen.scene.step).toBe("choice")
    })

    test("ready → the chains committed, nothing launched, every control given up", async() => {
        const game = shown()
        await played(game)
        const { battle, screen } = game
        screen.locks = { ...NO_BATTLE_LOCKS, round: "ready" }
        expect(screen.launchable).toBe(true)
        screen.launch()
        expect(battle.phase).toBe("preparation")
        expect(battle.awaited.units).toEqual([])
        expect(screen.launchable).toBe(false)
        expect(screen.drafts.size).toBe(0)
        for(const unit of playersOf(battle)) expect(screen.isLocked(unit)).toBe(true)
    })

    test("ready, the round then played elsewhere → the next preparation is the players' again", async() => {
        const game = shown()
        await played(game)
        const { battle, screen } = game
        screen.locks = { ...NO_BATTLE_LOCKS, round: "ready" }
        screen.launch()
        battle.advance()
        await played(game)
        battle.advance()
        await played(game)
        expect(screen.launchable).toBe(true)
        expect(screen.drafts.size).toBeGreaterThan(0)
    })

    test("gather → the screen draws the rounds, its button only says the players are ready", async() => {
        const game = shown({ ...NO_BATTLE_LOCKS, round: "gather" })
        await played(game)
        const { battle, screen } = game
        expect(battle.round).toBe(1)
        expect(screen.saysReady).toBe(true)
        screen.launch()
        expect(battle.phase).toBe("preparation")
        expect(game.readies()).toBe(1)
        expect(screen.launchable).toBe(false)
    })

    test("gather, the round started → played, and the next one drawn by the screen", async() => {
        const game = shown({ ...NO_BATTLE_LOCKS, round: "gather" })
        await played(game)
        const { battle, screen } = game
        screen.launch()
        screen.startRound()
        await played(game)
        expect(battle.round).toBe(2)
        expect(screen.drafts.size).toBeGreaterThan(0)
    })

    test("a chain committed elsewhere, the round started → its cards left the hand shown", async() => {
        const others = new Set<string>()
        const game = shown({ isLocked: unit => others.has(unit.name), round: "gather" })
        await played(game)
        const { battle, screen } = game
        const [unit] = playersOf(battle)
        others.add(unit.name)
        const before = screen.scene.of(unit)?.hand.length ?? 0
        battle.commit(unit, CardChain.leftToRight(unit.hand, unit.stats.chainSize.value))
        expect(screen.scene.of(unit)?.hand).toHaveLength(before)
        for(const each of battle.awaited.units) battle.commit(each, new CardChain())
        screen.startRound()
        expect(screen.scene.of(unit)?.hand.length).toBe(unit.hand.length)
    })

    test("a unit of the other team the only one planned → the viewpoint is its team", async() => {
        const game = shown()
        await played(game)
        const { battle, screen } = game
        const enemy = battle.units.find(unit => unit.team !== screen.viewpoint)
        if(!enemy) throw new Error("No enemy in the battle.")
        battle.control(enemy, "player")
        screen.locks = { isLocked: unit => unit !== enemy, round: "ready" }
        expect(screen.viewpoint).toBe(enemy.team)
    })

    test("ready for a round, the next drawn → the units of the players still animate", async() => {
        const game = shown({ ...NO_BATTLE_LOCKS, round: "gather" })
        await played(game)
        const { battle, setup, screen } = game
        screen.launch()
        screen.startRound()
        let flown = false
        for(let frame = 0; frame < 20000 && battle.round < 3 && !flown; frame++){
            screen.frame(setup.frame(), NO_WORLD, 1 / 20)
            await settled()
            flown = screen.scene.flight !== null
            if(screen.mode === "planning" && !screen.isLocked(playersOf(battle)[0])) break
        }
        expect(flown).toBe(true)
    })

    test("a round starting → its units listed while it draws", async() => {
        const game = shown()
        await settled()
        expect(game.screen.scene.order).toEqual(game.battle.initiative)
        expect(game.screen.scene.order.length).toBeGreaterThan(0)
    })

    test("a save come while a round plays back → the units shown stay listed", async() => {
        const game = shown({ ...ALL_BATTLE_LOCKS })
        const { battle, screen } = game
        const lineUp = async(): Promise<void> => {
            for(let turn = 0; turn < 10; turn++) await settled()
        }
        battle.advance()
        battle.load(battle.save())
        await lineUp()
        for(const unit of battle.awaited.units) battle.commit(unit, new CardChain())
        battle.load(battle.save())
        await lineUp()
        const shownBefore = screen.scene.order.filter(unit => screen.scene.alive(unit))
        expect(shownBefore.length).toBeGreaterThan(0)
        battle.advance()
        await lineUp()
        expect(screen.mode).toBe("playing")
        battle.advance()
        battle.load(battle.save())
        await settled()
        expect(screen.scene.order.filter(unit => screen.scene.alive(unit))).toEqual(shownBefore)
    })

    test("a unit coming in the order → listed after the one it follows", async() => {
        const game = shown()
        await played(game)
        const { screen } = game
        const [first, second, ...rest] = screen.scene.order
        screen.scene.reorder([first, ...rest])
        screen.scene.enterOrder(second, [first, second, ...rest])
        expect(screen.scene.order).toEqual([first, second, ...rest])
    })

    test("a body out of the order coming → left out of it", async() => {
        const game = shown()
        await played(game)
        const { screen } = game
        const [first, ...rest] = screen.scene.order
        screen.scene.enterOrder(first, rest)
        expect(screen.scene.order).toEqual([first, ...rest])
    })

    test("waiting → the screen launches nothing and starts nothing", async() => {
        const game = shown(ALL_BATTLE_LOCKS)
        await played(game)
        const { battle, screen } = game
        expect(battle.phase).toBe("draw")
        expect(screen.launchable).toBe(false)
        expect(screen.skippable).toBe(false)
        expect(screen.drafts.size).toBe(0)
    })

    test("waiting, a round playing back → it may be skipped, and skipping starts nothing", async() => {
        const game = shown(ALL_BATTLE_LOCKS)
        await played(game)
        const { battle, screen } = game
        expect(battle.phase).toBe("draw")
        battle.advance()
        await settled()
        for(const unit of battle.awaited.units) battle.commit(unit, new CardChain())
        battle.advance()
        for(let turn = 0; turn < 10 && screen.mode !== "playing"; turn++) await settled()
        expect(screen.mode).toBe("playing")
        expect(screen.skippable).toBe(true)
        const round = battle.round
        await played(game)
        expect(screen.mode).not.toBe("playing")
        expect(battle.round).toBe(round)
    })

    test("a load while another waits → what was left dropped, the last shown", async() => {
        const source = shown()
        await played(source)
        const save = source.battle.save()
        const game = shown(ALL_BATTLE_LOCKS)
        await played(game)
        const { battle, screen } = game
        battle.load(save)
        await settled()
        expect(screen.scene.of(battle.units[0])).toBeDefined()
        battle.load(save)
        battle.load(save)
        await settled()
        expect(screen.scene.of(battle.units[0])).toBeDefined()
    })

    test("another battle given → what was going on dropped, it is shown", async() => {
        const game = shown()
        await played(game)
        const { screen } = game
        const next = startedRun(4).newBattle()
        screen.engine = next
        await played(game)
        expect(screen.engine).toBe(next)
        expect(next.phase).toBe("preparation")
    })

    test("frames go by → it stands", async() => {
        const game = shown()
        await played(game)
        const { setup, screen } = game
        screen.frame(setup.frame(), NO_WORLD, 1 / 60)
        setup.ui.render()
        await settled()
    })
})
