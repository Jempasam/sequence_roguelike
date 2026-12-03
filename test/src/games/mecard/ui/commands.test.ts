import { describe, expect, test } from "vitest"
import { Console } from "@game/core-src/engine/console/Console"
import { DeckAi } from "@game/core-src/games/mecard/sim/ai/Bot"
import { LookaheadAi } from "@game/core-src/games/mecard/sim/ai/LookaheadAi"
import { RandomAi } from "@game/core-src/games/mecard/sim/ai/RandomAi"
import { CardChain } from "@game/core-src/games/mecard/sim/card/CardChain"
import { THRUST } from "@game/core-src/games/mecard/sim/card/subs/attack/Thrust"
import { STEP } from "@game/core-src/games/mecard/sim/card/subs/movement/Step"
import { FORGE_HALT } from "@game/core-src/games/mecard/sim/halt/subs/deck/ForgeHalt"
import { WHETSTONE } from "@game/core-src/games/mecard/sim/item/subs/stat/Whetstone"
import { Run } from "@game/core-src/games/mecard/sim/run/Run"
import { RunUnitRules } from "@game/core-src/games/mecard/sim/run/RunUnitRules"
import { BURN } from "@game/core-src/games/mecard/sim/status/subs/Burn"
import type { Battle } from "@game/core-src/games/mecard/sim/battle/Battle"
import type { Unit } from "@game/core-src/games/mecard/sim/battle/Unit"
import type { HaltType } from "@game/core-src/games/mecard/sim/halt/HaltType"
import { AMBIENT_EFFECTS } from "@game/core/mecard/ambient-effects"
import { LiveContext, registerCommands } from "@game/core/mecard/commands"
import type { MecardContext } from "@game/core/mecard/commands"
import { shippedTransitions } from "@game/core/mecard/visual-path"
import { hueOfName } from "@game/core-src/games/mecard/sync/lobby/Profile"
import { COOP_SEATS, ENEMY_SEATS, FIXED_SEATS } from "@game/core-src/games/mecard/sync/run/Seats"
import type { SeatMode, SeatPolicy } from "@game/core-src/games/mecard/sync/run/Seats"
import { startedRun } from "../../../fixtures/startedRun"

// --- Fixture builders ---

/** What a test plays with: the console, the run, the battle of the moment, the units whose hand changed. */
interface Game {
    readonly console: Console<MecardContext>
    readonly run: Run
    battle(): Battle
    readonly changed: Unit[]

    /** The sorts of halt visited on the spot, in order. */
    readonly visited: HaltType[]

    /** The transitions played, in order: the key of their visual, duration in seconds, and whether in reverse. */
    readonly transitions: (readonly [string, number, boolean])[]

    /** What the game was hosted with, in order. */
    readonly hostings: (readonly [SeatMode|null, SeatPolicy])[]

    /** The games connected to, in order: their code, and whether to play. */
    readonly connections: (readonly [string, boolean])[]

    /** The chats opened or left, in order: the role, the code, the name and the hue of the author. */
    readonly chats: (readonly [string, string|null, string, number])[]

    /** The benches opened by name, in order. */
    readonly benches: string[]

    /** The text the clipboard holds. */
    readonly board: { text: string }

    /** Whether a run is started, the main menu waiting when not. */
    readonly state: { playing: boolean }

    /** The ids of the ambient effects asked to start, in order. */
    readonly asked: string[]
}

/** A console over a run, its first battle started. */
function game(): Game {
    const run = startedRun(3)
    let battle = run.newBattle()
    const changed: Unit[] = []
    const visited: HaltType[] = []
    const transitions: (readonly [string, number, boolean])[] = []
    const hostings: (readonly [SeatMode|null, SeatPolicy])[] = []
    const connections: (readonly [string, boolean])[] = []
    const chats: (readonly [string, string|null, string, number])[] = []
    const board = { text: "" }
    const benches: string[] = []
    const state = { playing: true }
    const asked: string[] = []
    const unitRules = new RunUnitRules(run, text => made.print(text))
    const made: Console<MecardContext> = new Console<MecardContext>(new LiveContext(() => ({
        playing: state.playing,
        run, battle, unitRules,
        print: text => made.print(text),
        refresh: () => {},
        handChanged: unit => changed.push(unit),
        newBattle: () => { battle = run.newBattle() },
        playBattle: played => { battle = played },
        clipboard: {
            read: () => Promise.resolve(board.text),
            write: text => {
                board.text = text
                return Promise.resolve()
            },
        },
        restart: () => {},
        go: place => run.travel.go(place),
        showMap: () => {},
        visit: kind => visited.push(kind),
        showPnj: () => {},
        showArm: () => {},
        showLibrary: () => {},
        showConverter: () => benches.push("converter"),
        clearCatalog: () => 0,
        showParallax: () => {},
        showSprites: () => {},
        showAnim: blow => benches.push(`anim ${blow?.visual ?? "none"}`),
        playTransition: (transition, duration, reverse) => transitions.push([transition.visual, duration, reverse]),
        ambient: effects => {
            asked.push(...effects.map(effect => effect.id))
            return effects.map(effect => ({ effect, status: "lancé" }))
        },
        hostGame: (mode, policy) => hostings.push([mode, policy]),
        connect: (code, guest) => connections.push([code, guest]),
        openChat: (role, code, author) => chats.push([role, code, author.name, author.hue]),
        leaveChat: () => chats.push(["leave", null, "", 0]),
    })))
    registerCommands(made)
    return {
        console: made, run, battle: () => battle, changed, visited, transitions, hostings, connections, chats, board,
        state, benches, asked,
    }
}

/** The unit of the first hero. */
function lancer(battle: Battle): Unit {
    const unit = battle.units.find(each => each.name === "Lancier")
    if(!unit) throw new Error("No Lancier in the battle.")
    return unit
}

/** The errors the console printed. */
function errors(console: Console<MecardContext>): string[] {
    return console.lines.filter(line => line.kind === "error").map(line => line.text)
}

/** How many copies of a card cards hold. */
function copies(cards: readonly unknown[], card: unknown): number {
    return cards.filter(each => each === card).length
}

// --- Tests ---

describe("Mecard commands", () => {
    test("travel ambient with no argument → every effect asked once", () => {
        const { console, asked } = game()
        console.submit("travel ambient")
        expect(errors(console)).toEqual([])
        expect(asked.length).toBe(AMBIENT_EFFECTS.length)
    })

    test("travel ambient with an effect and a number → that effect asked that many times", () => {
        const { console, asked } = game()
        console.submit("travel ambient bird-flock 3")
        expect(errors(console)).toEqual([])
        expect(asked).toEqual(["bird-flock", "bird-flock", "bird-flock"])
    })

    test("travel ambient with an unknown effect → an error, nothing asked", () => {
        const { console, asked } = game()
        console.submit("travel ambient nothing")
        expect(errors(console).length).toBe(1)
        expect(asked).toEqual([])
    })

    test("help → a line for each command, no error", () => {
        const { console } = game()
        console.submit("help")
        expect(console.lines.filter(line => line.kind === "error")).toEqual([])
        expect(console.lines.length).toBe(console.commands.size + 1)
    })

    test("help of a group → its sub-commands", () => {
        const { console } = game()
        console.submit("help hand")
        expect(console.lines.some(line => line.text.includes("hand draw"))).toBe(true)
    })

    test("at the main menu, no run started → the commands on units, the run and the battle say so", () => {
        const { console, state, run } = game()
        state.playing = false
        const gold = run.gold
        for(const line of ["hand list Lancier", "unit heal Lancier","battle info", "run gold 5", "travel info"]){
            console.submit(line)
        }
        expect(errors(console)).toHaveLength(5)
        expect(errors(console).every(text => text.includes("Aucune partie démarrée"))).toBe(true)
        expect(run.gold).toBe(gold)
    })

    test("at the main menu → the catalogue and the lists of the game still answer", () => {
        const { console, state } = game()
        state.playing = false
        console.submit("catalogue")
        console.submit("card list")
        expect(errors(console)).toEqual([])
    })

    test("debug anim → the bench of the animations opened on the blow named, on none when none is", () => {
        const { console, benches } = game()
        console.submit("debug anim slash")
        console.submit("debug anim")
        expect(benches).toEqual(["anim slash", "anim none"])
        expect(errors(console)).toEqual([])
    })

    test("convertir → the bench of conversions opened, in a run or at the main menu", () => {
        const { console, state, benches } = game()
        console.submit("convertir")
        state.playing = false
        console.submit("convertir")
        expect(benches).toEqual(["converter", "converter"])
        expect(errors(console)).toEqual([])
    })

    test("hand add then hand remove → the card in hand then out, the chain planned again", () => {
        const { console, battle, changed } = game()
        const unit = lancer(battle())
        const before = copies(unit.hand, THRUST)
        console.submit("hand add Lancier Estoc")
        expect(copies(unit.hand, THRUST)).toBe(before + 1)
        console.submit("hand remove Lancier Estoc")
        expect(copies(unit.hand, THRUST)).toBe(before)
        expect(changed).toEqual([unit])
    })

    test("hand remove, completed → the cards of that hand only, each once", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        expect(console.suggestions("hand remove Lancier ")).toHaveLength(new Set(unit.hand).size)
    })

    test("hand discard with no card → the whole hand in the discard", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        const count = unit.hand.length
        console.submit("hand discard Lancier")
        expect(unit.hand).toEqual([])
        expect(unit.decks.all[0].discard).toHaveLength(count)
    })

    test("hand draw 2 → two cards from the pile", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        const [hand, pile] = [unit.hand.length, unit.decks.all[0].pile.length]
        console.submit("hand draw Lancier 2")
        expect(unit.hand).toHaveLength(hand + 2)
        expect(unit.decks.all[0].pile).toHaveLength(pile - 2)
    })

    test("deck add → the card drawn next", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        console.submit("deck add Lancier Avancer")
        expect(unit.decks.all[0].pile.at(-1)).toBe(STEP)
    })

    test("deck recycle → the discard back in the pile", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        console.submit("hand discard Lancier")
        const total = unit.decks.all[0].pile.length + unit.decks.all[0].discard.length
        console.submit("deck recycle Lancier")
        expect(unit.decks.all[0].discard).toEqual([])
        expect(unit.decks.all[0].pile).toHaveLength(total)
    })

    test("attr set → the base changed, a yes or no for a flag", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        console.submit("attr set Lancier chainSize 6")
        console.submit("attr set Lancier ordered oui")
        expect(unit.stats.chainSize.base).toBe(6)
        expect(unit.stats.ordered.base).toBe(true)
        expect(console.check("attr set Lancier ordered 3").valid).toBe(false)
    })

    test("item give → the item plugged in at once", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        const strengthBefore = unit.stats.strength.value
        console.submit("item give Lancier Pierre_à_aiguiser")
        expect(unit.items).toContain(WHETSTONE)
        expect(unit.stats.strength.value).toBe(strengthBefore + 1)
    })

    test("status add then remove → the status on, then off", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        console.submit("status add Lancier brûlure 3")
        expect(unit.statusOf(BURN)?.toString()).toBe("brûlure 3 rounds")
        console.submit("status remove Lancier brûlure")
        expect(unit.statusOf(BURN)).toBeUndefined()
    })

    test("run addcard, then battle reset → the new battle has the card", () => {
        const { console, run, battle } = game()
        const cards = run.heroes[0].decks[0].length
        console.submit("run addcard Lancier Estoc")
        console.submit("battle reset")
        const unit = lancer(battle())
        expect(unit.hand.length + unit.decks.all[0].pile.length).toBe(cards + 1)
    })

    test("each list and info → printed, no error", () => {
        const { console } = game()
        const lines = [
            "card list", "card list rare", "card info Estoc", "item list", "status list", "heart list",
            "monster list", "monster info Gobelin", "process list", "unit list", "unit info Lancier", "attr list Lancier",
            "hand list", "deck list Lancier", "battle info", "run info", "run hero Épéiste", "travel info",
            "travel places",
        ]
        for(const line of lines) console.submit(line)
        expect(console.lines.filter(line => line.kind === "error")).toEqual([])
    })

    test("travel goto a place of the first layer → the party there", () => {
        const { console, run } = game()
        const [word] = console.suggestions("travel goto ")
        console.submit(`travel goto ${word}`)
        expect(console.lines.filter(line => line.kind === "error")).toEqual([])
        expect(run.travel.place).toBe(run.travel.journey.layers[0][0])
    })

    test("run gold 99 → 99 gold", () => {
        const { console, run } = game()
        console.submit("run gold 99")
        expect(run.gold).toBe(99)
    })

    test("run fuse two cards of a hero → one fusion in their place", () => {
        const { console, run } = game()
        const hero = run.heroes[0]
        const cards = hero.decks[0].length
        console.submit("run fuse Lancier Estoc Viser")
        expect(hero.decks[0]).toHaveLength(cards - 1)
        expect(hero.decks[0].at(-1)?.name).toBe("Estoc + Viser")
    })

    test("travel map → a line for each layer, no error", () => {
        const { console } = game()
        console.submit("travel map")
        expect(console.lines.filter(line => line.kind === "error")).toEqual([])
        expect(console.lines.filter(line => line.text.startsWith("Couche"))).toHaveLength(13)
    })

    test("debug transition → the one named played, forward by default, for the duration and the way typed", () => {
        const { console, transitions } = game()
        const [key] = shippedTransitions()
        const name = key
        const capitalized = name[0].toUpperCase() + name.slice(1)
        for(const line of [`debug transition ${name}`, `debug transition ${capitalized} 400`, `debug transition ${name} 2000 envers`]){
            console.submit(line)
        }
        expect(console.lines.filter(line => line.kind === "error")).toEqual([])
        expect(transitions).toEqual([[key, 1.5, false], [key, 0.4, false], [key, 2, true]])
    })

    test("debug transition unnamed, unknown, of a duration of 0 or an unknown way → refused, nothing played", () => {
        const { console, transitions } = game()
        const name = shippedTransitions()[0]
        const lines = ["debug transition", "debug transition fenêtre", `debug transition ${name} 0`, `debug transition ${name} 500 côté`]
        for(const line of lines) console.submit(line)
        expect(errors(console)).toHaveLength(4)
        // The old command is gone.
        console.submit(`transition ${name}`)
        expect(errors(console)).toHaveLength(5)
        expect(transitions).toEqual([])
    })

    test("travel visit → the place visited where the party stands, fights not offered", () => {
        const { console, run, visited } = game()
        console.submit("travel visit Forge")
        expect(visited).toEqual([FORGE_HALT])
        expect(run.travel.place).toBeNull()
        expect(console.check("travel visit Combat").valid).toBe(false)
    })

    test("travel jump → the party on that place, its next places offered; out of the map → an error", () => {
        const { console, run } = game()
        console.submit("travel jump 3 1")
        expect(run.travel.place).toBe(run.travel.journey.layers[2][0])
        expect(run.travel.next).toBe(run.travel.journey.layers[2][0].next)
        console.submit("travel jump 99 1")
        expect(errors(console)).toHaveLength(1)
    })

    test("travel put → a halt in that layer, led to by the layer before and leading to the one after; out of the map → an error", () => {
        const { console, run } = game()
        const { journey } = run.travel
        const before = journey.layers[2].length
        console.submit("travel put Forge 3")
        const halt = journey.layers[2].find(place => place.halt === FORGE_HALT)
        expect(journey.layers[2]).toHaveLength(before + 1)
        expect(journey.layers[1].every(place => place.next.includes(halt!))).toBe(true)
        expect(halt?.next).toEqual(journey.layers[3])
        console.submit("travel put Forge 99")
        console.submit("travel put Sortie 1")
        expect(errors(console)).toHaveLength(2)
    })

    test("travel floor → that floor, before its first layer; travel reroll → a new map", () => {
        const { console, run } = game()
        console.submit("travel jump 2 1")
        console.submit("travel floor Mine")
        expect(run.travel.floor.type.name).toBe("Mine")
        expect(run.travel.floor.level).toBe(2)
        expect(run.travel.place).toBeNull()
        console.submit("travel floor Enfer 7")
        expect(run.travel.floor.level).toBe(7)
        const journey = run.travel.journey
        console.submit("travel reroll")
        expect(run.travel.journey).not.toBe(journey)
    })

    test("run hire, tame, merge, fire → the party changed", () => {
        const { console, run } = game()
        console.submit("run hire Archère")
        console.submit("run tame Gobelin")
        expect(run.heroes.map(hero => hero.name)).toEqual(["Lancier", "Épéiste", "Archère", "Gobelin"])
        expect(run.heroes[3].controller).toBe("bot")
        console.submit("run merge Lancier Épéiste")
        console.submit("run fire Archère")
        expect(run.heroes.map(hero => hero.name)).toEqual(["Lancier-Épéiste", "Gobelin"])
        expect(console.check("run merge Gobelin Gobelin").valid).toBe(false)
        expect(errors(console)).toEqual([])
    })

    test("run fire the last of the party → an error, the party kept", () => {
        const { console, run } = game()
        console.submit("run fire Lancier")
        console.submit("run fire Épéiste")
        expect(run.heroes.map(hero => hero.name)).toEqual(["Épéiste"])
        expect(errors(console)).toHaveLength(1)
    })

    test("run control bot, then run usable and unusable → a bot hero carrying, then not", () => {
        const { console, run } = game()
        console.submit("run control Lancier bot")
        expect(run.heroes[0].controller).toBe("bot")
        console.submit("run usable Lancier Potion_de_soin")
        expect(run.heroes[0].usables.map(each => each.usable.name)).toEqual(["Bouteille d'estoc", "Potion de soin"])
        console.submit("run unusable Lancier Potion_de_soin")
        expect(run.heroes[0].usables.map(each => each.usable.name)).toEqual(["Bouteille d'estoc"])
        expect(errors(console)).toEqual([])
    })

    test("host spectate → hosted with nothing to give, the first free by default", () => {
        const { console, hostings } = game()
        console.submit("host spectate")
        expect(hostings).toEqual([[null, FIXED_SEATS]])
        expect(errors(console)).toEqual([])
    })

    test("host coop fixed, host enemy random → their modes, the second drawing", () => {
        const { console, hostings } = game()
        console.submit("host coop fixed")
        console.submit("host enemy random")
        expect(hostings[0]).toEqual([COOP_SEATS, FIXED_SEATS])
        expect(hostings[1][0]).toBe(ENEMY_SEATS)
        expect(hostings[1][1]).not.toBe(FIXED_SEATS)
    })

    test("host with an unknown mode → an error, nothing hosted", () => {
        const { console, hostings } = game()
        console.submit("host duel")
        expect(hostings).toEqual([])
        expect(errors(console)).toHaveLength(1)
    })

    test("connect → the code, and whether the player comes to play", () => {
        const { console, connections } = game()
        console.submit("connect K7QX2M spectate")
        console.submit("connect K7QX2M play")
        expect(connections).toEqual([["K7QX2M", false], ["K7QX2M", true]])
    })

    test("connect without saying why → an error, nothing connected", () => {
        const { console, connections } = game()
        console.submit("connect K7QX2M")
        expect(connections).toEqual([])
        expect(errors(console)).toHaveLength(1)
    })

    test("chat host → opens a chat as the name and hue given, the hue of the name by default", () => {
        const { console, chats } = game()
        console.submit("chat host Alice 200")
        console.submit("chat host")
        expect(chats).toEqual([["host", null, "Alice", 200], ["host", null, "Joueur", hueOfName("Joueur")]])
    })

    test("chat join → the code, then the name and hue", () => {
        const { console, chats } = game()
        console.submit("chat join K7QX2M Bob 120")
        expect(chats).toEqual([["join", "K7QX2M", "Bob", 120]])
    })

    test("chat join with a hue that is no number → an error, nothing opened", () => {
        const { console, chats } = game()
        console.submit("chat join K7QX2M Bob chartreuse")
        expect(chats).toEqual([])
        expect(errors(console)).toHaveLength(1)
    })

    test("chat leave → leaves the chat", () => {
        const { console, chats } = game()
        console.submit("chat leave")
        expect(chats).toEqual([["leave", null, "", 0]])
    })
})

describe("Mecard battle commands", () => {
    /** The first living unit named after a word. */
    const named = (battle: Battle, word: string): Unit => {
        const unit = battle.living.find(each => each.name.startsWith(word))
        if(!unit) throw new Error(`No ${word} in the battle.`)
        return unit
    }

    test("battle arena → the party and a dummy of ten life packed in six hearts, an endless battle", () => {
        const { console, battle, run } = game()
        console.submit("battle arena")
        expect(errors(console)).toEqual([])
        expect(battle().endless).toBe(true)
        expect(battle().living.filter(unit => unit.team === run.heroesTeam)).toHaveLength(run.heroes.length)
        expect(named(battle(), "Mannequin").life).toBe(6)
    })

    test("a dummy killed in an arena → the battle goes on, a dummy back at the end of the round", () => {
        const { console, battle } = game()
        console.submit("battle arena")
        const arena = battle()
        const first = named(arena, "Mannequin")
        first.hearts.slay(null)
        arena.startRound()
        for(const unit of arena.initiative) arena.commit(unit, CardChain.leftToRight([], 0))
        arena.endPreparation()
        arena.playRound()
        expect(arena.phase).not.toBe("over")
        expect(first.alive).toBe(false)
        expect(named(arena, "Mannequin")).not.toBe(first)
    })

    test("run rules → each rule given once, listed in the order they apply, then cleared", () => {
        const { console } = game()
        console.submit("run rules smart smart3")
        console.submit("run rules strip chemin")
        console.submit("run rules moves")
        console.submit("run rules smart")
        expect(errors(console)).toEqual([])
        console.clear()
        console.submit("run rules list")
        const listed = console.lines.map(line => line.text).join(" ")
        expect(listed.indexOf("Chemin")).toBeLessThan(listed.indexOf("permanentes"))
        expect(listed.indexOf("permanentes")).toBeLessThan(listed.indexOf("« smart »"))
        expect(listed).not.toContain("smart3")
        console.submit("run rules clear")
        console.clear()
        console.submit("run rules list")
        expect(console.lines.map(line => line.text).join(" ")).not.toContain("permanentes")
    })

    test("run rules all → every rule, the AI finding its way by default", () => {
        const { console } = game()
        console.submit("run rules all")
        console.clear()
        console.submit("run rules list")
        const listed = console.lines.map(line => line.text).join(" ")
        for(const word of ["Avancer", "Chemin", "mélange", "permanentes", "smart8_path"]) expect(listed).toContain(word)
    })

    test("run rules with an AI that is not smart or a card unknown → refused", () => {
        const { console } = game()
        console.submit("run rules smart deck")
        console.submit("run rules strip tourner")
        expect(errors(console)).toHaveLength(2)
    })

    test("run bot → the AI of the bots changed in this battle and the next ones, an unknown one refused", () => {
        const { console, battle, run } = game()
        const before = battle().bot
        console.submit("run bot random")
        expect(errors(console)).toEqual([])
        expect(battle().bot).not.toBe(before)
        expect(battle().bot).toBeInstanceOf(RandomAi)
        expect(run.bot).toBe(battle().bot)
        expect(run.newBattle().bot).toBe(run.bot)
        console.submit("run bot smart")
        expect(run.bot).toBeInstanceOf(LookaheadAi)
        expect(battle().bot).toBe(run.bot)
        console.submit("run bot deck")
        expect(run.bot).toBeInstanceOf(DeckAi)
        const kept = run.bot
        console.submit("run bot nothing")
        expect(errors(console)).not.toEqual([])
        expect(run.bot).toBe(kept)
        expect(battle().bot).toBe(kept)
    })

    test("battle decor in a shaped arena → it takes that look, an unknown one refused", () => {
        const { console, battle } = game()
        console.submit("battle fight la-galerie-profonde")
        console.submit("battle decor rivages")
        expect(errors(console)).toEqual([])
        expect(battle().arena.look?.visual).toBe("rivages")
        console.submit("battle decor inconnu")
        expect(errors(console)).not.toEqual([])
        expect(battle().arena.look?.visual).toBe("rivages")
    })

    test("battle decor in the plain square → told it has none, left as it was", () => {
        const { console, battle } = game()
        console.submit("battle arena")
        console.submit("battle decor rivages")
        expect(errors(console)).toEqual([])
        expect(battle().arena.look).toBeNull()
        expect(console.lines.at(-1)?.text).toContain("pas de décor")
    })

    test("battle win, then lose → the battle ends for good, on the right side", () => {
        const { console, battle, run } = game()
        console.submit("battle arena")
        console.submit("battle win")
        expect(battle().endless).toBe(false)
        expect(battle().living.some(unit => unit.team !== run.heroesTeam)).toBe(false)
        const other = game()
        other.console.submit("battle lose")
        const ours = other.run.heroesTeam
        expect(other.battle().living.some(unit => unit.team === ours && unit.decisive)).toBe(false)
    })

    test("battle create → a dummy, an ally controlled by the players, a foe a bot", () => {
        const { console, battle, run } = game()
        console.submit("battle create 50 50")
        const dummyUnit = named(battle(), "Mannequin")
        expect(dummyUnit.controller).toBe("bot")
        console.submit("battle create 10 90 Gobelin ally")
        const ally = battle().living.find(unit => unit.name.startsWith("Gobelin") && unit.team === run.heroesTeam)
        expect(ally?.controller).toBe("player")
        console.submit("battle create 10 10 Gobelin enemy bot")
        expect(errors(console)).toEqual([])
        console.submit("battle create 101 10")
        expect(errors(console)).toHaveLength(1)
    })

    test("battle < create ; edit → each command reads the state the one before left", () => {
        const { console, battle } = game()
        const before = battle().living.filter(unit => unit.name.startsWith("Mannequin")).length
        console.submit("battle create < 50 50 ; 50 60")
        expect(errors(console)).toEqual([])
        expect(battle().living.filter(unit => unit.name.startsWith("Mannequin")).length).toBe(before + 2)
        console.submit("battle < create 10 10 Gobelin enemy ; edit Gobelin kit Mage")
        expect(errors(console)).toEqual([])
        expect(battle().living.some(unit => unit.name.startsWith("Mage"))).toBe(true)
    })

    test("battle edit → damage, hearts, items, cards, statuses of one unit", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        const life = unit.life
        console.submit("battle edit Lancier damage 1")
        expect(unit.life).toBe(life - 1)
        const hand = copies(unit.hand, THRUST)
        console.submit("battle edit Lancier card add Estoc 3")
        expect(copies(unit.hand, THRUST)).toBe(hand + 3)
        console.submit("battle edit Lancier card remove Estoc 2")
        expect(copies(unit.hand, THRUST)).toBe(hand + 1)
        console.submit("battle edit Lancier card clear")
        expect(unit.hand.length).toBe(0)
        console.submit("battle edit Lancier item clear")
        expect(unit.items.length).toBe(0)
        console.submit("battle edit Lancier item add Pierre_à_aiguiser 2")
        console.submit("battle edit Lancier status add Brûlure")
        console.submit("battle edit Lancier status clear")
        expect(unit.statuses.size).toBe(0)
        const hearts = unit.hearts.all.length
        console.submit("battle edit Lancier heart add rouge 2")
        expect(unit.hearts.all.length).toBe(hearts + 2)
        console.submit("battle edit Lancier heart remove rouge 1")
        expect(errors(console)).toEqual([])
        console.submit("battle edit Lancier remove")
        expect(battle().units.includes(unit)).toBe(false)
    })

    test("battle edit kit, monster, pet → the unit is replaced, its place, team and controller kept", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        const { team, controller } = unit
        const position = unit.position
        console.submit("battle edit Lancier monster Gobelin")
        expect(errors(console)).toEqual([])
        expect(battle().units.includes(unit)).toBe(false)
        const goblin = battle().living.find(each => each.name.startsWith("Gobelin") && each.team === team)
        if(!goblin) throw new Error("No goblin on the side of the replaced unit.")
        expect(goblin.team).toBe(team)
        expect(goblin.controller).toBe(controller)
        expect(goblin.position).toBe(position)
        console.submit("battle edit Gobelin kit Mage")
        expect(battle().units.includes(goblin)).toBe(false)
        console.submit("battle edit Mage pet Loup")
        expect(named(battle(), "Loup").team).toBe(team)
        expect(errors(console)).toEqual([])
        console.submit("battle edit Loup kit Inconnu")
        expect(errors(console)).toHaveLength(1)
    })

    test("battle edit heart clear → the unit dies, and no edit finds it afterwards", () => {
        const { console, battle } = game()
        const unit = lancer(battle())
        console.submit("battle edit Lancier heart clear")
        expect(unit.alive).toBe(false)
        console.submit("battle edit Lancier remove")
        expect(errors(console)).toHaveLength(1)
    })

    test("battle save then load → the same battle again, from the clipboard", async() => {
        const { console, battle, board } = game()
        const before = battle().living.length
        console.submit("battle save")
        await new Promise(resolve => setTimeout(resolve))
        expect(JSON.parse(board.text)).toHaveProperty("units")
        console.submit("battle edit Lancier remove")
        console.submit("battle load")
        await new Promise(resolve => setTimeout(resolve))
        expect(errors(console)).toEqual([])
        expect(battle().living).toHaveLength(before)
    })

    test("battle load of nothing readable → an error line, the battle left alone", async() => {
        const { console, battle, board } = game()
        const kept = battle()
        board.text = "pas du json"
        console.submit("battle load")
        await new Promise(resolve => setTimeout(resolve))
        expect(battle()).toBe(kept)
        expect(console.lines.some(line => line.text.includes("presse-papier"))).toBe(true)
    })
})
