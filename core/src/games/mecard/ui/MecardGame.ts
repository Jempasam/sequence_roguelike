import { AssetError } from "../../../engine/assets"
import type { Assets } from "../../../engine/assets"
import { Fault } from "../../../engine/net"
import { Console, CONSOLE_KEY, CONSOLE_SECOND_KEY, ConsoleView } from "../../../engine/console"
import type { SoundPlayer } from "../../../engine/audio"
import type { Painter } from "../../../engine/gpu"
import type { InputFrame } from "../../../engine/input"
import { Button } from "../../../engine/ui"
import type { Layer, Theme, UiRoot } from "../../../engine/ui"
import type { ClipboardPort, TimerPort } from "../../../platform"
import { Run } from "../sim/run/Run"
import type { FloorType } from "../sim/floor/Floor"
import type { Battle } from "../sim/battle/Battle"
import { RunBroadcaster } from "../sync/run/RunBroadcaster"
import { RunHost } from "../sync/run/RunHost"
import type { SeatMode, SeatPolicy } from "../sync/run/Seats"
import type { SyncLink, SyncRoom, SyncSender } from "../sync/SyncChannel"
import type { HostBoard } from "../sync/hosts/HostDirectory"
import type { Chat } from "../sync/chat/Chat"
import { ChatGuest } from "../sync/chat/ChatGuest"
import { ChatHost } from "../sync/chat/ChatHost"
import type { ChatAuthor } from "../sync/chat/ChatMessage"
import { ChatScreen } from "./chat/ChatScreen"
import { LobbyController } from "./lobby/LobbyController"
import { LobbyScreen } from "./lobby/LobbyScreen"
import { duelRaceTable, versusTable } from "../sim/mode/subs/duelRace/DuelRaceTableMode"

import type { RaceScreen, RaceTableBench } from "../sim/mode/subs/duelRace/DuelRaceTableMode"
import type { DuelRacePlayer } from "../sim/mode/subs/duelRace/players/DuelRacePlayer"
import type { DuelAccess } from "../sim/mode/subs/duelRace/players/HubPort"
import { RaceTab } from "./duel/RaceTab"
import type { RaceTabAlign } from "./duel/RaceTab"
import { randomDuelMode } from "../sim/mode/subs/randomDuel/RandomDuelMode"
import { tournamentMode } from "../sim/mode/subs/tournament/TournamentMode"
import { BracketPanel } from "./duel/BracketPanel"
import { PromptPanel } from "./duel/PromptPanel"
import { draftMode } from "../sim/mode/subs/draft/DraftMode"
import { sabotageMode } from "../sim/mode/subs/sabotage/SabotageMode"
import { dungeonMasterMode } from "../sim/mode/subs/dungeonMaster/DungeonMasterMode"
import { monsterBuilderMode } from "../sim/mode/subs/monsterBuilder/MonsterBuilderMode"
import type { DraftBench, DraftContext } from "../sim/mode/subs/draft/DraftMode"
import { gameModeAsLobbyMode } from "../sync/mode/gameModeAsLobbyMode"
import { runTableMode } from "../sim/mode/subs/runTable/RunTableMode"
import type { ClientRuns } from "../sim/mode/subs/runTable/RunTableMode"
import type { Seatable } from "../sync/run/Seats"
import { TEST_MODE } from "../sync/lobby/modes/TestMode"

import type { SaveSlot } from "../../../engine/save"
import type { RunSave } from "../sim/save/runSave"
import { RunSaver } from "../persist/RunSaver"
import { PlayerCatalog } from "../persist/PlayerCatalog"
import { RunHistorian } from "../persist/RunHistorian"
import { RunUnitRules } from "../sim/run/RunUnitRules"
import { ALL_FLOORS } from "../sim/catalog/floors"
import type { CatalogSave } from "../sim/save/catalogSave"
import { ghostOfEntry } from "../sim/save/historySave"
import type { Ghost } from "../sim/fight/FightType"
import type { History } from "../sim/save/historySave"
import { HistoryScreen } from "./history/HistoryScreen"

import { LiveContext, registerCommands } from "./commands"
import type { MecardContext, MecardHost } from "./commands"
import { ConverterScreen } from "./catalog/ConverterScreen"
import { LibraryScreen } from "./library/LibraryScreen"
import { lendPictures } from "./look/pictureShelf"
import { FloorBorders } from "./look/borders"
import { UnitSprites } from "./look/UnitSprites"
import { GuideScreen } from "./guide/GuideScreen"
import { MainMenuScreen } from "./menu/MainMenuScreen"
import { PnjScreen } from "./pnj/PnjScreen"
import { NO_RUN_LOCKS, RunScreen } from "./run/RunScreen"
import { controlRun, seatRun, viewRun } from "./run/runWiring"
import { Forwarded } from "./forward/Forwarded"
import { RunParticleLink } from "./particles/RunParticleLink"
import { Ambient } from "./travel/ambient/Ambient"
import { seededRandom } from "../../../engine/particles"
import { UiSoundLink } from "./sound/UiSoundLink"
import { QuitPopup } from "./hud/QuitPopup"
import { ArmScreen } from "./travel/ArmScreen"
import { ParallaxScreen } from "./travel/ParallaxScreen"
import { AnimationBenchScreen } from "./look/AnimationBenchScreen"
import { SpriteBenchScreen } from "./look/SpriteBenchScreen"
import type { Visual } from "../sim/base/Visual"
import { Scope } from "../../../lifetime"
import type { Removable } from "../../../lifetime"

/** The share of the height of the screen the console takes, from the top. */
const CONSOLE_SHARE = 0.45

/**
 * Where the tab of a race lies across the screen, by what the run shows under it: moved to leave the
 * interface of the screen free.
 */
const RACE_TAB_ALIGN: Readonly<Record<"map"|"battle", RaceTabAlign>> = { map: "center", battle: "center" }

/** Time that never passes: what the modes that need none are given when there is no network. */
const IDLE_TIMER: TimerPort = { after: () => ({ cancel: () => {} }), now: () => 0 }

/** What a run of a lobby, shown in place of the player's own, tells the screen. */
interface SharedRun {
    onReady: (() => void)|null
    onOver?: (() => void)|null

    /** A battle was shown to its end. */
    onSeen?: ((battle: Battle) => void)|null
}

/** A room opened for others to connect to. */
export interface OpenedRoom extends SyncSender {
    /** The clients connected one by one, none when they cannot be told apart. */
    readonly room: SyncRoom|null

    /** Settles with the code of the room once it is open, or with why it never opens. It never rejects. */
    readonly ready: Promise<string|Fault>

    /** Told once, when the room cannot be kept: its connection to the server is lost for good. */
    readonly ended?: { add(handler: (fault: Fault) => void): Removable }

    /** Close the room. */
    close(): void
}

/** How the game reaches the others. */
export interface MecardNetwork {
    /** Open a room for others to connect to. */
    open(): OpenedRoom

    /**
     * Leave the game for the one a room holds.
     *
     * @param guest - Does the player come to play, rather than to watch?
     */
    connect(code: string, guest: boolean): void

    /** Join a room as a client that speaks to its host, without leaving this game. */
    join(code: string): JoinedRoom

    /** Join the list of the rooms hosted, shared with everyone looking at it. It never rejects. */
    directory(): Promise<HostBoard|Fault>

    /** Where time goes: the deadlines of a race. */
    readonly timer: TimerPort
}

/** A room joined as a client, to speak to its host. */
export interface JoinedRoom {
    /** The way to the host, none when it cannot be spoken to. */
    readonly link: SyncLink|null

    /** Settles with the code of the room once it is joined, or with why it never is. It never rejects. */
    readonly ready: Promise<string|Fault>

    /** Told once, when the room cannot be kept. */
    readonly ended: { add(handler: (fault: Fault) => void): Removable }

    /** Told each time the connection is lost and the client tries to come back to the room. */
    readonly reconnecting?: { add(handler: () => void): Removable }

    /** Told each time the client is back in the room. */
    readonly reconnected?: { add(handler: () => void): Removable }

    /** Leave the room. */
    close(): void
}

/** A group chat opened from the game, and the session it lives on. */
interface OpenedChat {
    readonly chat: Chat
    readonly close: () => void
}

/**
 * Dungeon of the Mecard, played: a run on a {@link RunScreen}, back to the start after a defeat. The console
 * lies over it all, and the benches of the characters and of the forearm in its place.
 *
 * @remarks
 * Given a channel to viewers, it tells them the run through a {@link RunBroadcaster}, which only reads it:
 * nothing of the game knows it is watched. Hosted from the console, it tells a room the same way, and a
 * {@link RunHost} has clients play units: the screen only says the players are ready, and this game starts
 * the round once the host says everyone is.
 */
export class MecardGame {


    public run: Run

    public get battle(): Battle { return this.#screen.battleScreen.engine }

    /** The main menu. */
    public get menu(): MainMenuScreen { return this.#menu }

    /** The history of the games that ended. */
    public get history(): HistoryScreen { return this.#history }

    /** The lobby, none without a network. */
    public get lobby(): LobbyScreen|null { return this.#lobby }

    constructor(
        theme: Theme,

        /** The interface the game lays its panels in. */
        public readonly ui: UiRoot,

        /** Where the pictures of the journey come from. */
        assets: Assets,

        /** The seed of the first run. */
        seed: number,

        /** Where a point of the interface, in virtual pixels, lies in the world, in its pixels. */
        toWorld: (x: number, y: number) => readonly [number, number],

        /** Where a point of the world, in its pixels, lies in the interface, in virtual pixels. */
        toUi: (x: number, y: number) => readonly [number, number],

        /** Where the battles and the journey go to their viewers, none when nobody watches. */
        viewers: SyncSender|null = null,

        /** How it reaches the others, none in an environment without a network. */
        network: MecardNetwork|null = null,

        /** The clipboard of the system, none when it has none: the battle commands copy and paste with it. */
        clipboard: ClipboardPort|null = null,

        /** What plays the sounds of the run, none when the game is played silent. */
        sounds: SoundPlayer|null = null,

        /** The version of the game, written in each game of the history, none when it is not known. */
        private readonly gameVersion?: string,
    ){
        this.#seed = seed
        this.#network = network
        this.run = this.#newRun()
        this.#catalog.attach(this.run)
        // Made first, so what hears of a battle gets its units already changed.
        this.#unitRules = new RunUnitRules(this.run, text => this.#console.print(text))
        // Made before the screen, so it hears each battle before the screen starts its first round.
        this.#broadcaster =viewers ? new RunBroadcaster(this.run, viewers) : null
        const forwarded = new Forwarded(error => this.#console.print(String(error)))
        // Listens to the interface for as long as the game lives: nothing to let go of.
        const uiSound = sounds ? new UiSoundLink(ui, sounds) : null
        const sprites = new UnitSprites()
        const borders = new FloorBorders()
        lendPictures(theme, sprites.picture)
        this.#particles = new RunParticleLink(this.run, forwarded, () => sprites.gold)
        this.#ambient = new Ambient(seededRandom(seed), error => this.#console.print(String(error)))
        // Made before the screen, so the transitions it lays lie over them.
        this.#pnj = new PnjScreen(theme, ui, {
            report: text => this.#console.print(text),
            leave: () => this.#leaveBench(),
        }, assets)
        this.#arm = new ArmScreen(theme, ui, {
            report: text => this.#console.print(text),
            leave: () => this.#leaveBench(),
        }, assets)
        this.#parallax = new ParallaxScreen(theme, ui, {
            report: text => this.#console.print(text),
            print: text => this.#console.print(text),
            clipboard,
            leave: () => this.#leaveBench(),
        }, assets)
        this.#spriteBench = new SpriteBenchScreen(theme, ui, {
            report: text => this.#console.print(text),
            print: text => this.#console.print(text),
            clipboard,
            leave: () => this.#leaveBench(),
        }, sprites)
        this.#animationBench = new AnimationBenchScreen(theme, ui, {
            report: text => this.#console.print(text),
            leave: () => this.#leaveBench(),
        }, sprites)
        this.#library = new LibraryScreen(theme, ui, { leave: () => this.#leaveBench() }, sprites, this.#catalog)
        this.#converter = new ConverterScreen(
            theme, ui, { leave: () => this.#leaveBench() }, sprites, this.#catalog,
        )
        this.#screen = new RunScreen(ui, this.run, {
            theme, assets, sprites, toWorld, toUi, sounds: uiSound, forwarded,
            particles: this.#particles,
            ambient: this.#ambient,
            // The party fell: its save is gone, back to the menu to start again.
            restart: () => {
                if(this.#shared) this.#shared.onOver?.()
                else this.#menuOn()
            },
            ready: () => {
                this.#host?.ready()
                this.#shared?.onReady?.()
            },
            // A duel shown to its end: the screen leaves it only then, whatever the network said meanwhile.
            seen: battle => this.#shared?.onSeen?.(battle),
            report: text => this.report(text),
        })
        // Whichever run the screen shows, the player's own or one of a table, is heard.
        this.#view = viewRun(this.run, this.#screen, sounds, forwarded, this.#ambient)
        void sprites.load(ui.gpu, assets).catch((error: unknown) => {
            if(!(error instanceof AssetError)) throw error
            this.#console.print(`Les sprites des unités n'ont pas pu être chargés : ${error.message}`)
        })
        void borders.load(ui.gpu, assets, ALL_FLOORS)
        const actions: Omit<MecardHost, "run"|"battle"|"playing"|"unitRules"> = {
            print: text => this.#console.print(text),
            refresh: () => {
                const { battleScreen, travelScreen } = this.#screen
                battleScreen.refresh()
                if(travelScreen.visible) travelScreen.refresh()
            },
            handChanged: unit => this.#screen.battleScreen.handChanged(unit),
            newBattle: () => this.#newBattle(),
            playBattle: battle => this.#playBattle(battle),
            clipboard,
            restart: () => void this.restart(),
            go: place => {
                this.#travelOn()
                this.#screen.travelScreen.go(place)
            },
            showMap: () => this.#travelOn(),
            visit: type => {
                this.#travelOn()
                this.run.travel.visit(type)
            },
            showPnj: () => this.#pnjOn(),
            showArm: () => this.#armOn(),
            showParallax: parallax => this.#parallaxOn(parallax),
            showSprites: sprite => this.#spritesOn(sprite),
            showAnim: blow => this.#animOn(blow),
            showLibrary: playerOnly => this.#libraryOn(playerOnly),
            clearCatalog: () => this.#catalog.clear(),
            showConverter: () => this.#converterOn(),
            hostGame: (mode, policy) => this.hostGame(mode, policy),
            connect: (code, guest) => this.#connect(code, guest),
            openChat: (role, code, author) => this.openChat(role, code, author),
            leaveChat: () => this.leaveChat(),
            ambient: effects => this.#ambient.trigger(effects),
            playTransition: (transition, duration, reverse) => {
                void this.#screen.transitions.play(transition, {
                    duration,
                    reverse,
                    onMiddle: () => this.#console.print("Transition : milieu."),
                    onEnd: () => this.#console.print("Transition : fin."),
                })
            },
        }
        // The run shown, not the one played alone: a hosted table or a duel shows a run of its own.
        const shownRules = (): RunUnitRules => {
            this.#unitRules.engine = this.#screen.engine
            return this.#unitRules
        }
        const host = (): MecardHost => ({
            ...actions,
            playing: this.#playing,
            run: this.#screen.engine,
            battle: this.battle,
            get unitRules(){ return shownRules() },
        })
        this.#console = new Console<MecardContext>(new LiveContext(host))
        registerCommands(this.#console)
        this.#console.print("Console : tape help pour la liste des commandes.")
        this.#consoleView = new ConsoleView(theme, this.#console)
        this.#consoleView.visible = false
        // Made last among the screens, so it lies over them.
        this.#menu = new MainMenuScreen(theme, ui, {
            newGame: () => this.#startNewGame(),
            continueGame: () => this.#continueGame(),
            openGuide: () => this.#guideOn(),
            openHistory: () => void this.#historyOn(),
            openLibrary: () => this.#libraryOn(true),
            openMultiplayer: () => this.#lobbyOn(),
            report: text => this.#console.print(text),
        }, assets)
        // Over the menu, which it replaces while it is read.
        this.#guide = new GuideScreen(theme, ui, { leave: () => this.#menuOn() }, undefined, () => sprites.paper)
        this.#history = new HistoryScreen(
            theme, ui, { leave: () => this.#menuOn() }, sprites, { borders, clipboard },
        )
        this.#chat = new ChatScreen(theme, ui, { leave: () => this.leaveChat() })
        this.#menu.hasNetwork = network !== null
        this.#bench = {
            race: firstFloor => this.#raceShared(firstFloor),
            create: () => this.#newSharedRun(),
            showOwned: (run, isGuests, ready, over) => this.#showOwned(run, isGuests, ready, over),
            showSeat: (run, units, ready) => this.#showSeat(run, units, ready),
            startRound: () => this.#screen.battleScreen.startRound(),
            hideRun: () => this.#hideTable(),
            showBattle: (battle, units, ready) => this.#showDuel(battle, units, ready),
            showBracket: (bracket, watch) => this.#bracketPanel.show(bracket, watch),
            hideBracket: () => this.#bracketPanel.hide(),
            showPrompt: (prompt, context, choose) => {
                this.#promptPanel.show(prompt, (context as DraftContext).picks, choose)
            },
            hidePrompt: () => this.#promptPanel.hide(),
            report: text => this.#console.print(text),
            timer: network?.timer ?? IDLE_TIMER,
        }
        this.#raceTab = new RaceTab(theme, ui, () => this.#lobbyController?.members ?? [], {
            sprites, onLeave: () => this.#leaveShared(),
        })
        const modes = [
            TEST_MODE,
            gameModeAsLobbyMode(runTableMode(this.#bench), this.#bench, this.#bench.timer),
            gameModeAsLobbyMode(duelRaceTable(this.#bench), this.#bench, this.#bench.timer),
            gameModeAsLobbyMode(versusTable(this.#bench), this.#bench, this.#bench.timer),
            gameModeAsLobbyMode(randomDuelMode(this.#bench), this.#bench, this.#bench.timer),
            gameModeAsLobbyMode(tournamentMode(this.#bench), this.#bench, this.#bench.timer),
            gameModeAsLobbyMode(draftMode(this.#bench), this.#bench, this.#bench.timer),
            gameModeAsLobbyMode(sabotageMode(this.#bench), this.#bench, this.#bench.timer),
            gameModeAsLobbyMode(dungeonMasterMode(this.#bench), this.#bench, this.#bench.timer),
            gameModeAsLobbyMode(monsterBuilderMode(this.#bench), this.#bench, this.#bench.timer),
        ]
        this.#lobbyController = network ? new LobbyController(network, modes) : null
        this.#lobby = this.#lobbyController ? new LobbyScreen(theme, ui, this.#lobbyController, {
            leave: () => this.#leaveLobby(),
            report: text => this.#console.print(text),
        }, clipboard, sprites) : null
        // Made after the lobby, so they lie over it: what the players of a mode read and choose while it plays.
        this.#bracketPanel = new BracketPanel(theme, ui, () => this.#lobbyController?.members ?? [], sprites)
        this.#promptPanel = new PromptPanel(
            theme, ui, () => this.#lobbyController?.members ?? [], () => this.#lobbyController?.selfId ?? null, sprites,
        )
        // Over the run of a lobby, to leave it.
        const exit = new Button(theme, "Quitter la partie")
        exit.onActivate = () => this.#leaveShared()
        this.#exit = ui.addLayer("shared")
        this.#exit.content.add(exit, { x: "end", y: "start", offsetX: -4, offsetY: 4 })
        this.#exit.content.visible = false
        // The popup layer: over the run and its exit button, under the console.
        this.#quit = new QuitPopup(theme, ui.addLayer("popup"))
        // Over the menu and the guide too, so it can be opened from the main menu.
        ui.addLayer("console").content.add(this.#consoleView, { x: "start", y: "start", offsetX: 4, offsetY: 4 })
        this.#menuOn()
    }


    /** Read the input, then let what is shown play and draw: the run, or a bench. */
    public frame(input: InputFrame, world: Painter, dt: number): void {
        this.#consoleView.resize(this.ui.width - 8, Math.floor(this.ui.height * CONSOLE_SHARE))
        this.ui.handle(input)
        this.#openConsole(input)
        this.#askToQuit()
        if(this.#guide.visible) this.#guide.frame(input)
        else if(this.#history.visible) this.#history.frame(input)
        else if(this.#chat.visible) this.#chat.frame()
        else if(this.#lobby?.visible) this.#lobby.frame()
        else if(this.#menu.visible) this.#menu.frame()
        else if(this.#pnj.visible) this.#pnj.frame()
        else if(this.#arm.visible) this.#arm.frame()
        else if(this.#parallax.visible) this.#parallax.frame()
        else if(this.#animationBench.visible) this.#animationBench.frame(dt)
        else if(this.#library.visible) this.#library.frame(input)
        else if(this.#converter.visible) this.#converter.frame(input)
        // The tab of a race holds its own way out: the button only lies over the other shared games.
        this.#exit.content.visible = this.#shared !== null && this.#screen.visible && !this.#raceTab.active
        this.#raceTab.visible = this.#shared !== null && this.#screen.visible
        this.#raceTab.align = RACE_TAB_ALIGN[this.#raceTabSpot()]
        this.#raceTab.frame(dt)
        const playing = this.#lobbyController?.playing ?? false
        this.#bracketPanel.visible = playing
        this.#promptPanel.visible = playing
        // A game that is over leaves no question or bracket behind for the next one to show.
        if(!playing){
            this.#bracketPanel.hide()
            this.#promptPanel.hide()
        }
        this.#screen.frame(input, world, dt)
    }


    /**
     * Keep the run in progress in a slot from now on, and offer in the menu to go on with the one it holds.
     * Until then, nothing is kept.
     */
    public keep(slot: SaveSlot<RunSave>): void {
        this.#saves = slot
        this.#saver?.dispose()
        this.#saver = new RunSaver(this.run, slot, text => this.#console.print(text))
        if(this.#menu.visible) void this.#readSave()
    }

    /**
     * Write each game that ends in a slot from now on, and show the games it holds in the history of the menu.
     * Until then, nothing is written and the history is empty.
     */
    public keepHistory(slot: SaveSlot<History>): void {
        this.#historySlot = slot
        this.#historian?.dispose()
        this.#historian = new RunHistorian(
            this.run, slot, () => this.#seed, text => this.#console.print(text), Date.now, () => this.gameVersion,
        )
    }

    /**
     * Keep what the player finds in a slot from now on, and show what it holds in the catalogue of the menu.
     * Until then, what is found is kept for this game only.
     */
    public keepCatalog(slot: SaveSlot<CatalogSave>): void {
        this.#catalog.slot = slot
        void this.#catalog.load()
    }

    /** Print what went wrong in the console. */
    public report(text: string): void {
        console.error(text)
        this.#console.print(text)
    }

    /**
     * Open a room, and print its code once it is open.
     *
     * @param mode - What the clients are given to play, none for clients that only watch.
     * @throws {@link Error} With no network, when already hosted, or during a battle, which a client
     *   connecting could not be told.
     */
    public hostGame(mode: SeatMode|null, policy: SeatPolicy): void {
        if(!this.#network) throw new Error("Le réseau n'est pas disponible ici.")
        if(this.#hosted) throw new Error("La partie est déjà hébergée.")
        if(this.run.phase !== "travel") throw new Error("Une partie s'héberge depuis le voyage.")
        const room = this.#network.open()
        // Made first: a battle told to the room has its units given already.
        if(mode && room.room) this.#seatGuests(room.room, mode, policy)
        this.#hosted = { room, broadcaster: new RunBroadcaster(this.run, room) }
        void room.ready.then(code => {
            if(!(code instanceof Fault)){
                this.#console.print(`Code de la partie : ${code}`)
                return
            }
            this.#stopHosting()
            this.#printFault(`La partie n'a pas pu être hébergée : ${code.describe()}`)
        })
    }

    /**
     * Open a group chat on a session of its own, and show it: host a room others join, or join one.
     *
     * @remarks
     * This is the only place that knows how the chat's session is opened: the chat and its screen are given a
     * room or a link already made, so what composes rooms later replaces this and nothing else.
     *
     * @param code - The code of the room to join, none when hosting.
     * @throws {@link Error} With no network, or when a chat is open already.
     */
    public openChat(role: "host"|"join", code: string|null, author: ChatAuthor): void {
        if(!this.#network) throw new Error("Le réseau n'est pas disponible ici.")
        if(this.#opened) throw new Error("Un chat est déjà ouvert : chat leave pour le quitter.")
        if(role === "host") this.#openHostedChat(this.#network, author)
        else this.#openJoinedChat(this.#network, code ?? "", author)
    }

    /** Close the group chat and its session, and leave its screen. Nothing happens with none open. */
    public leaveChat(): void {
        const opened = this.#opened
        if(!opened) return
        this.#opened = null
        opened.chat.dispose()
        opened.close()
        const wasShown = this.#chat.visible
        this.#chat.detach()
        this.#chat.visible = false
        if(wasShown) this.#leaveBench()
    }

    /** Start a new run from the start of its journey, once the history is read for its first map to hold ghosts. */
    public async restart(): Promise<void> {
        if(this.#restarting) return
        this.#restarting = true
        let ghosts: readonly Ghost[]
        try {
            ghosts = await this.#readGhosts()
        } finally {
            this.#restarting = false
        }
        this.run.backToMap()
        this.#seed++
        this.run = this.#newRun(ghosts)
        this.#catalog.attach(this.run)
        this.#unitRules.engine = this.run
        if(this.#host) this.#host.engine = this.run
        if(this.#broadcaster) this.#broadcaster.engine = this.run
        if(this.#hosted) this.#hosted.broadcaster.engine = this.run
        if(this.#saver) this.#saver.engine = this.run
        if(this.#historian) this.#historian.engine = this.run
        this.#screen.engine = this.run
        this.#playing = true
        this.#travelOn()
    }


    readonly #menu: MainMenuScreen
    readonly #guide: GuideScreen
    #saves: SaveSlot<RunSave>|null = null
    #saver: RunSaver|null = null
    readonly #history: HistoryScreen
    #historySlot: SaveSlot<History>|null = null
    #historian: RunHistorian|null = null
    readonly #catalog = new PlayerCatalog(null, text => this.#console.print(text))
    readonly #screen: RunScreen
    readonly #pnj: PnjScreen
    readonly #arm: ArmScreen
    readonly #parallax: ParallaxScreen
    readonly #spriteBench: SpriteBenchScreen
    readonly #animationBench: AnimationBenchScreen
    readonly #library: LibraryScreen
    readonly #converter: ConverterScreen
    readonly #broadcaster: RunBroadcaster|null
    /** The rules changing the units of each battle, of the player's run or of the table they last ran. */
    readonly #unitRules: RunUnitRules
    readonly #view: { dispose(): void }
    readonly #particles: RunParticleLink
    readonly #ambient: Ambient
    readonly #console: Console<MecardContext>

    /** Tell the player of a fault in the game console, and the JavaScript console too. */
    #printFault(text: string): void {
        console.error(text)
        this.#console.print(text)
    }

    readonly #consoleView: ConsoleView<MecardContext>
    readonly #network: MecardNetwork|null
    readonly #chat: ChatScreen
    readonly #lobby: LobbyScreen|null
    readonly #lobbyController: LobbyController|null
    readonly #exit: Layer

    /** The popup that asks whether to go back to the main menu. */
    readonly #quit: QuitPopup

    /** The run of a lobby the screen shows in place of the one of the player, none when there is none. */
    #shared: SharedRun|null = null
    #sharedCount = 0

    /** The duel of a lobby the screen shows, with the run it is played on, none when there is none. */
    #duel: { onReady: (() => void)|null, onSeen: ((battle: Battle) => void)|null, readonly run: Run }|null = null

    /** The run of a table the screen shows, with what it tells the screen. */
    #table: {
        readonly run: Run
        readonly shared: SharedRun
        /** What listens to the run for the screen, taken back with the table. */
        readonly watching?: Scope
    }|null = null

    /** What the modes of the lobby ask of the screen. */
    readonly #bench: RaceTableBench & DraftBench & ClientRuns
    readonly #raceTab: RaceTab
    readonly #bracketPanel: BracketPanel
    readonly #promptPanel: PromptPanel

    /** The group chat open, and what closes its session, none when there is none. */
    #opened: OpenedChat|null = null

    /** The room the game is hosted in, and what tells it the run, none when it is not hosted. */
    #hosted: { readonly room: OpenedRoom, readonly broadcaster: RunBroadcaster }|null = null

    /** What has clients play units, none when they only watch. */
    #host: RunHost|null = null

    #seed: number

    /**
     * Whether the commands may act on the run shown: a run played alone, or a table run by its owner. Not at the
     * main menu, nor over the run of a host, which a command would only change until the host tells it again.
     */
    #playing = false

    /** Whether the bench shown was opened from the menu, rather than from the run. */
    #benchFromMenu = false

    /** A run of the current seed, the errors of what listens to it told in the console. */
    #newRun(ghosts: readonly Ghost[] = []): Run {
        return new Run(this.#seed, error => {
            this.#console.print(error instanceof Error ? error.message : String(error))
        }, undefined, ghosts)
    }

    /** Whether a new run is being made, the history being read: another is not asked for meanwhile. */
    #restarting = false

    /** Open the console when its key was pressed and nothing took the press: open, the console takes it. */
    #openConsole(input: InputFrame): void {
        const pressed = input.events.some(event => {
            return event.type === "key-down" && (event.code === CONSOLE_KEY || event.code === CONSOLE_SECOND_KEY)
                && !event.consumed
        })
        if(pressed) this.#consoleView.open()
    }

    /** Ask whether to go back to the main menu when `cancel` was pressed over the run and nothing took the press. */
    #askToQuit(): void {
        if(!this.#screen.visible || this.#quit.isOpen) return
        for(const occurrence of this.ui.actions.occurrences){
            if(occurrence.action !== "cancel" || occurrence.consumed) continue
            occurrence.consume()
            const endsForAll = this.#shared !== null && this.#lobbyController?.isHost === true
            this.#quit.open(() => this.#quitToMenu(), endsForAll ? "Terminer la partie pour tous ?" : undefined)
            return
        }
    }

    /** Leave the run for the main menu: a lobby game is left as its button does, a game alone is put aside. */
    #quitToMenu(): void {
        if(this.#shared){
            this.#leaveShared()
            return
        }
        if(this.#lobbyController?.code){
            this.#leaveLobby()
            return
        }
        this.#stopHosting()
        this.#menuOn()
    }

    /** Have the clients of a room play units, the screen waiting for them. */
    #seatGuests(room: SyncRoom, mode: SeatMode, policy: SeatPolicy): void {
        const host = new RunHost(this.run, room, mode, policy, () => this.#screen.battleScreen.startRound())
        host.faulted.add(fault => this.#printFault(fault.describe()))
        this.#host = host
        controlRun(this.#screen, this.run, unit => host.isGuests(unit))
    }

    /**
     * Close everything this game holds open: the chat, the hosted room, the lobby and its list, then what
     * listens to the run and the screens holding textures.
     */
    public dispose(): void {
        this.leaveChat()
        this.#stopHosting()
        this.#lobbyController?.leave()
        this.#lobbyController?.watch(false)
        this.#hideTable()
        this.#saver?.dispose()
        this.#historian?.dispose()
        this.#unitRules.dispose()
        this.#broadcaster?.dispose()
        this.#view.dispose()
        this.#particles.dispose()
        this.#screen.dispose()
        this.#menu.dispose()
        this.#parallax.dispose()
        this.#pnj.dispose()
        this.#arm.dispose()
    }

    /** Close the room, the game played alone again. */
    #stopHosting(): void {
        this.#host?.dispose()
        this.#host = null
        this.#hosted?.broadcaster.dispose()
        this.#hosted?.room.close()
        this.#hosted = null
        this.#screen.locks = NO_RUN_LOCKS
    }

    /** Host a room for the chat alone, and show the chat at once: the title tells the code once open. */
    #openHostedChat(network: MecardNetwork, author: ChatAuthor): void {
        const room = network.open()
        if(!room.room){
            room.close()
            throw new Error("Cette plateforme ne distingue pas les clients : pas de chat.")
        }
        const chat = new ChatHost(room.room, room, author)
        this.#showChat(chat, () => room.close(), "Chat · ouverture...")
        void room.ready.then(code => {
            if(this.#opened?.chat !== chat) return
            if(code instanceof Fault){
                this.leaveChat()
                this.#printFault(`Le chat n'a pas pu être hébergé : ${code.describe()}`)
                return
            }
            this.#chat.title = `Chat · code ${code}`
            this.#console.print(`Code du chat : ${code}`)
        })
    }

    /** Join the room of a chat, and show the chat at once: it is the title that tells when it is joined. */
    #openJoinedChat(network: MecardNetwork, code: string, author: ChatAuthor): void {
        const joined = network.join(code)
        if(!joined.link){
            joined.close()
            throw new Error("Cette plateforme ne permet pas de parler à l'hôte : pas de chat.")
        }
        const chat = new ChatGuest(joined.link, author)
        const ended = joined.ended.add(fault => {
            if(this.#opened?.chat !== chat) return
            this.leaveChat()
            this.#printFault(`Le chat s'est arrêté : ${fault.describe()}`)
        })
        this.#showChat(chat, () => {
            ended.remove()
            joined.close()
        }, "Chat · connexion...")
        void joined.ready.then(opened => {
            if(this.#opened?.chat !== chat) return
            if(opened instanceof Fault){
                this.leaveChat()
                this.#printFault(`Le chat n'a pas pu être rejoint : ${opened.describe()}`)
                return
            }
            this.#chat.title = `Chat · code ${opened}`
        })
    }

    /** Show a chat opened, over what is shown. */
    #showChat(chat: Chat, close: () => void, title: string): void {
        this.#opened = { chat, close }
        this.#openBench()
        this.#chat.show(chat, title)
    }

    /** Leave the game for the one a room holds. */
    #connect(code: string, guest: boolean): void {
        if(!this.#network) throw new Error("Le réseau n'est pas disponible ici.")
        this.#network.connect(code, guest)
    }

    /** Fight the place the party stands on again, whatever was going on left. */
    #newBattle(): void {
        this.#benchesOff()
        this.run.backToMap()
        this.run.startBattle()
    }

    /** Fight a battle made apart, whatever was going on left. */
    #playBattle(battle: Battle): void {
        this.#benchesOff()
        this.run.backToMap()
        this.run.playBattle(battle)
    }

    /** Go back to the map, whatever was going on left, and show it. */
    #travelOn(): void {
        this.#benchesOff()
        this.#screen.showMap()
    }

    /** Show the main menu alone, with the choice of going on if a run is kept. */
    #menuOn(): void {
        this.#quit.close()
        this.#screen.visible = false
        this.#pnj.visible = false
        this.#arm.visible = false
        this.#parallax.visible = false
        this.#spriteBench.visible = false
        this.#animationBench.visible = false
        this.#library.visible = false
        this.#converter.visible = false
        this.#guide.visible = false
        this.#history.visible = false
        this.#chat.visible = false
        if(this.#lobby) this.#lobby.visible = false
        this.#menu.visible = true
        this.#playing = false
        void this.#readSave()
    }

    /** The games of the history, for a new run to bring back in its fights against ghosts. None when it is unreadable. */
    async #readGhosts(): Promise<readonly Ghost[]> {
        try {
            const entries = (await this.#historySlot?.load())?.entries ?? []
            return entries.filter(each => each.heroes.length > 0).map(ghostOfEntry)
        } catch(error){
            this.#console.print(`L'historique n'a pas pu être lu, aucun fantôme : ${String(error)}`)
            return []
        }
    }

    /** Show the history alone, the menu left where it stands, with the games kept. */
    async #historyOn(): Promise<void> {
        try {
            this.#history.entries = (await this.#historySlot?.load())?.entries ?? []
        } catch(error){
            this.#history.entries = []
            this.#console.print(`L'historique n'a pas pu être lu : ${String(error)}`)
        }
        this.#menu.visible = false
        this.#history.visible = true
    }

    /** Show the lobby alone, the menu left where it stands. */
    #lobbyOn(): void {
        if(!this.#lobby) return
        this.#menu.visible = false
        this.#lobby.visible = true
    }

    /**
     * Show the run of a table to its owner, who plays what the clients do not. Told again when who plays what
     * changes: the run is shown once.
     */
    #showOwned(run: Run, isGuests: (unit: Seatable) => boolean, ready: () => void, over: () => void): void {
        const first = this.#table?.run !== run
        const shared = { onReady: ready, onOver: over }
        this.#table = { run, shared }
        this.#shared = shared
        controlRun(this.#screen, run, isGuests)
        if(!first) return
        // The owner of a table runs it: its commands act on the run the clients are told.
        this.#playing = true
        this.#travelOn()
    }

    /** Show the run of a table to a client, which plays the units it is given, once there is a run to show. */
    #showSeat(run: Run, units: readonly string[], ready: () => void): void {
        const first = this.#table?.run !== run
        const shared = { onReady: ready }
        const watching = first ? new Scope() : this.#table?.watching
        this.#table = { run, shared, ...watching && { watching } }
        this.#shared = shared
        seatRun(this.#screen, run, units)
        if(!first || !watching) return
        // A client only shows the run its host tells, which would overwrite what a command changed.
        this.#playing = false
        const show = (): void => {
            if(this.#table?.run === run && !this.#screen.visible) this.#benchesOff()
        }
        watching.track(run.loaded.add(show), run.battleStarted.add(show))
    }

    /** Take the run of a table off the screen. */
    #hideTable(): void {
        const table = this.#table
        this.#table = null
        table?.watching?.remove()
        if(table) this.#closeShared(table.shared)
    }

    /** A run of its own for a lobby, which the saves of the player never see. */
    #newSharedRun(firstFloor?: FloorType): Run {
        return new Run(this.#seed * 7919 + ++this.#sharedCount, error => {
            this.#console.print(error instanceof Error ? error.message : String(error))
        }, firstFloor)
    }

    /** Show a new run for a player of a race, its own: the race shows over it what happens to its duels. */
    #raceShared(firstFloor: FloorType|null): RaceScreen {
        const run = this.#newSharedRun(firstFloor ?? undefined)
        const shared: SharedRun = { onReady: null }
        const disposers: (() => void)[] = []
        this.#shared = shared
        controlRun(this.#screen, run, null)
        // A race is a game with others: a command would be a way to cheat.
        this.#playing = false
        this.#travelOn()
        return {
            run,
            follow: player => disposers.push(this.#followRace(run, shared, player)),
            close: () => {
                for(const dispose of disposers) dispose()
                this.#raceTab.detach()
                this.#closeShared(shared)
            },
        }
    }

    /** What the run shows under the tab of the race: the battle, or the map. */
    #raceTabSpot(): "map"|"battle" {
        return this.#screen.battleScreen.visible ? "battle" : "map"
    }

    /**
     * Show the duels of a player of a race on its run: the duel it fights or watches takes the screen, with
     * only its units to plan, and the map comes back when it is over. What it says is ready goes to the hub.
     *
     * @returns What stops showing it.
     */
    #followRace(
        run: Run, shared: SharedRun, player: DuelRacePlayer,
    ): () => void {
        this.#raceTab.follow(player)
        let access: { readonly units: readonly string[], submit(): void }|null = null
        let shown: Battle|null = null
        const show = (duel: DuelAccess): void => {
            access = duel
            shown = duel.battle
            seatRun(this.#screen, run, duel.units)
            run.backToMap()
            run.playBattle(duel.battle)
        }
        shared.onReady = () => access?.submit()
        // Back to the map once the duel was shown to its end, not when the network says it is over.
        shared.onSeen = battle => {
            if(battle !== shown) return
            shown = null
            access = null
            controlRun(this.#screen, run, null)
            this.#screen.showMap()
        }
        const observers = [
            player.fighting.add(show),
            player.watching.add(show),
        ]
        return () => {
            shared.onReady = null
            shared.onSeen = null
            for(const observer of observers) observer.remove()
        }
    }

    /**
     * Show a duel of a lobby on a run of its own, with only the units given to plan: the player says it is ready with
     * the same button as in any battle. The map never shows, for the game has none.
     */
    #showDuel(battle: Battle, units: readonly string[], ready: () => void): void {
        let duel = this.#duel
        if(!duel){
            duel = { onReady: null, onSeen: null, run: this.#newSharedRun() }
            this.#duel = duel
            this.#shared = duel
            this.#playing = false
        }
        duel.onReady = ready
        // The duel is left when it was seen to its end: the network only brings the battle there, the screen goes
        // at its own pace. A newer duel shown meanwhile is not left.
        duel.onSeen = seen => { if(seen === battle) this.#hideDuel() }
        seatRun(this.#screen, duel.run, units)
        this.#benchesOff()
        duel.run.backToMap()
        duel.run.playBattle(battle)
    }

    /** Take the duel of a lobby off the screen: the lobby is shown while the next one is waited for. */
    #hideDuel(): void {
        const duel = this.#duel
        this.#duel = null
        if(duel) this.#closeShared(duel)
    }

    /** Take the run of a lobby off the screen, the player's own back in its place, and show the lobby. */
    #closeShared(shared: object): void {
        if(this.#shared !== shared) return
        this.#quit.close()
        this.#shared = null
        controlRun(this.#screen, this.run, null)
        this.#unitRules.engine = this.run
        this.#playing = false
        this.#screen.visible = false
        if(this.#lobby) this.#lobby.visible = true
    }

    /**
     * Leave the run of the lobby: the host ends it for everyone, a client leaves the game and stays in the room,
     * or leaves the room for a game that cannot be left on its own.
     */
    #leaveShared(): void {
        const controller = this.#lobbyController
        if(controller?.isHost) controller.stop()
        else if(!controller?.quitGame()) this.#leaveLobby()
    }

    /** Leave the lobby, and the room if the player is in one, for the menu. */
    #leaveLobby(): void {
        this.#lobbyController?.leave()
        this.#lobby?.reset()
        this.#menuOn()
    }

    /** Show the guide alone, the menu left where it stands. */
    #guideOn(): void {
        this.#menu.visible = false
        this.#guide.visible = true
    }

    /** Learn whether a run is kept, and grey the menu's choice of going on with it if none is. */
    async #readSave(): Promise<void> {
        const saves = this.#saves
        if(!saves){
            this.#menu.hasSave = false
            return
        }
        try {
            this.#menu.hasSave = await saves.load() !== null
        } catch(error){
            this.#menu.hasSave = false
            this.#console.print(`La sauvegarde n'a pas pu être lue : ${String(error)}`)
        }
    }

    /** Leave the menu for a new run, the one kept forgotten once the new one leaves its first halt. */
    #startNewGame(): void {
        this.#menu.visible = false
        void this.restart()
    }

    /** Leave the menu for the run kept. */
    #continueGame(): void {
        const saves = this.#saves
        if(!saves) return
        saves.load().then(save => {
            if(!save) return
            this.run.backToMap()
            this.run.load(save)
            this.#menu.visible = false
            this.#playing = true
            this.#travelOn()
        }, (error: unknown) => {
            this.#console.print(`La sauvegarde n'a pas pu être lue : ${String(error)}`)
        })
    }

    /** Hide the benches, the run shown again. */
    #benchesOff(): void {
        this.#menu.visible = false
        this.#guide.visible = false
        this.#history.visible = false
        this.#chat.visible = false
        if(this.#lobby) this.#lobby.visible = false
        this.#pnj.visible = false
        this.#arm.visible = false
        this.#parallax.visible = false
        this.#spriteBench.visible = false
        this.#animationBench.visible = false
        this.#library.visible = false
        this.#converter.visible = false
        if(!this.#screen.visible) this.#screen.visible = true
    }

    /**
     * Hide all that a bench lies over, the menu and the guide too, and remember where it was opened from: the
     * menu, or the run. Going from a bench to another keeps what was remembered.
     */
    #openBench(): void {
        if(this.#menu.visible || this.#guide.visible) this.#benchFromMenu = true
        else if(this.#screen.visible) this.#benchFromMenu = false
        this.#menu.visible = false
        this.#guide.visible = false
        this.#history.visible = false
        this.#chat.visible = false
        if(this.#lobby) this.#lobby.visible = false
        this.#screen.visible = false
        this.#pnj.visible = false
        this.#arm.visible = false
        this.#parallax.visible = false
        this.#spriteBench.visible = false
        this.#animationBench.visible = false
        this.#library.visible = false
        this.#converter.visible = false
    }

    /** Leave a bench for where it was opened from: the menu, or the run. */
    #leaveBench(): void {
        if(this.#benchFromMenu) this.#menuOn()
        else this.#travelOn()
        this.#benchFromMenu = false
    }

    /** Show the bench of the characters alone, the run left where it stands. */
    #pnjOn(): void {
        this.#openBench()
        this.#pnj.visible = true
    }

    /** Show the bench of the forearm alone, the run left where it stands. */
    #armOn(): void {
        this.#openBench()
        this.#arm.visible = true
    }

    /** Show the bench of the parallaxes alone, on the one a visual names, the run left where it stands. */
    #parallaxOn(parallax: Visual): void {
        this.#openBench()
        this.#parallax.visible = true
        this.#parallax.show(parallax)
    }

    /** Show the bench of the sprites alone, on the one a visual names, the run left where it stands. */
    #spritesOn(sprite: Visual|null): void {
        this.#openBench()
        this.#spriteBench.visible = true
        this.#spriteBench.show(sprite)
    }

    /** Show the bench of the animations of the blows alone, on the one a visual names, the run left where it stands. */
    #animOn(blow: Visual|null): void {
        this.#openBench()
        this.#animationBench.visible = true
        this.#animationBench.show(blow)
    }

    /** Show the catalogue alone, the run left where it stands. */
    #libraryOn(playerOnly = false): void {
        this.#openBench()
        this.#library.playerOnly = playerOnly
        this.#library.visible = true
    }

    /** Show the bench of conversions alone, the run left where it stands. */
    #converterOn(): void {
        this.#openBench()
        this.#converter.visible = true
    }


}
