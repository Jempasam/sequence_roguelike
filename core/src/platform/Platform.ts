import type { AssetsPort } from "./AssetsPort"
import type { AudioPort } from "./AudioPort"
import type { ClipboardPort } from "./ClipboardPort"
import type { FocusPort } from "./FocusPort"
import type { GfxPort } from "./GfxPort"
import type { InputPort } from "./InputPort"
import type { LoopPort } from "./LoopPort"
import type { NetPort } from "./NetPort"
import type { StoragePort } from "./StoragePort"
import type { SyncPort } from "./SyncPort"
import type { TimerPort } from "./TimerPort"

/**
 * Everything core needs from its environment. `web/` and `desktop/` each build one and hand it to
 * `startGame`, so core never touches a browser or Node API directly.
 */
export interface Platform {
    readonly gfx: GfxPort
    readonly loop: LoopPort
    readonly input: InputPort
    readonly clipboard: ClipboardPort
    readonly assets: AssetsPort
    readonly storage: StoragePort

    /** The speakers, none in an environment without any: the game is then played silent. */
    readonly audio?: AudioPort

    /** The focus of the window, none in an environment that never loses it: nothing is then held back. */
    readonly focus?: FocusPort

    /** The network, none in an environment without one. */
    readonly net?: NetPort

    /** The address of the signaling server, none in an environment without a network. */
    readonly signaling?: string

    /** The timers, none in an environment without any: no session nor deadline then waits for a time. */
    readonly timer?: TimerPort

    /** The channel to the other clients of the game, none when it is played alone. */
    readonly sync?: SyncPort

    /**
     * Start over on the game a room holds, this one left.
     *
     * @param guest - Does the player come to play, rather than to watch?
     */
    connect?(code: string, guest: boolean): void
}
