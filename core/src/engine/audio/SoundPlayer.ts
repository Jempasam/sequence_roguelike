import type { AudioPort, Cancel, Sound, TimerPort, Voice } from "../../platform"
import type { Assets, AssetPath } from "../assets"

import type { SoundFilter } from "./SoundFilter"
import type { SoundSettings } from "./SoundSettings"

/** The path of a sound shipped with the game. */
export type SoundPath = Extract<AssetPath, `${string}.wav` | `${string}.ogg`>

/** What one sound is played with, over what its channel gives. */
export interface SoundOptions {
    /** The volume of this sound, as a factor: 1 plays it as it is. */
    readonly volume?: number

    /** The filters this sound goes through, after those of its channel. */
    readonly filters?: readonly SoundFilter[]

    /** How long to wait before it plays, in milliseconds: none, or no timer to wait with, plays it now. */
    readonly delay?: number
}

/** A sound that loops, as its player hushes it and brings it back. */
interface Loop {
    /** Start its voice, nothing while its sound is not loaded. */
    sing(): void

    /** Stop its voice, if it has one. */
    hush(): void
}

/**
 * Plays the sounds of the game on channels, as loud and filtered as the player chose.
 *
 * @remarks
 * A sound is loaded and decoded the first time it is asked for, or earlier by {@link SoundPlayer.preload},
 * and the voice starts once it is. A sound that cannot be loaded is told once to `report` and never played:
 * the game goes on silent on that sound rather than stopping.
 */
export class SoundPlayer {


    constructor(
        /** What the player chose to hear. */
        public readonly settings: SoundSettings,

        /** The speakers. */
        public readonly port: AudioPort,

        /** Where the files of the sounds come from. */
        public readonly assets: Assets,

        /** Where what cannot be loaded or decoded is told. */
        public readonly report: (text: string) => void,

        /** What waits for the sounds played late, none when there is none: they then play at once. */
        public readonly timer: TimerPort|null = null,
    ){}


    /** Load sounds, so the first time each is played it starts at once. */
    public preload(paths: readonly SoundPath[]): void {
        for(const path of paths) this.#sound(path)
    }

    /**
     * Play a sound once on a channel. Its volume is the master one, the channel one and its own, and it
     * goes through the filters of its channel, then its own.
     */
    public play(channel: string, path: SoundPath, options: SoundOptions = {}): void {
        this.#begin(channel, path, options, false)
    }

    /**
     * Play a sound again and again on a channel, from its start, until the voice returned is stopped. It goes
     * the way {@link SoundPlayer.play} does, and stopping it before it was heard, whether it was still
     * loading or waiting, means it never is.
     */
    public loop(channel: string, path: SoundPath, options: SoundOptions = {}): Voice {
        return this.#begin(channel, path, options, true)
    }

    /**
     * Hush what loops until {@link SoundPlayer.resumeLoops}, each voice stopped as a voice is. Their handles
     * still hold: stopping one meanwhile means it never comes back, and a loop asked for meanwhile is only
     * heard once they resume. The sounds played once go on. Suspending twice does nothing.
     */
    public suspendLoops(): void {
        if(this.#isSuspended) return
        this.#isSuspended = true
        for(const loop of this.#loops.values()) loop.hush()
    }

    /** Play again, from their start, the loops hushed by {@link SoundPlayer.suspendLoops}. */
    public resumeLoops(): void {
        if(!this.#isSuspended) return
        this.#isSuspended = false
        for(const loop of this.#loops.values()) loop.sing()
    }

    /**
     * Let the sounds go, and play none more: a sound still loading is dropped when it arrives, one still
     * waiting is never played, and what loops is stopped.
     */
    public dispose(): void {
        this.#isDisposed = true
        this.#sounds.clear()
        for(const wait of this.#waits) wait.cancel()
        this.#waits.clear()
        for(const handle of [...this.#loops.keys()]) handle.stop()
    }


    /** The sounds asked for, each loaded once, none when it could not be. */
    readonly #sounds = new Map<SoundPath, Promise<Sound|null>>()
    readonly #waits = new Set<Cancel>()
    /** What loops and was not stopped, by the handle given for it. */
    readonly #loops = new Map<Voice, Loop>()
    #isSuspended = false
    #isDisposed = false

    #begin(channel: string, path: SoundPath, options: SoundOptions, loop: boolean): Voice {
        let stopped = this.#isDisposed
        let voice: Voice|null = null
        let loaded: Sound|null = null
        let wait: Cancel|null = null
        const sing = (): void => {
            if(loaded) voice = this.#start(loaded, channel, options, loop)
        }
        const hush = (): void => {
            voice?.stop()
            voice = null
        }
        const handle: Voice = {
            stop: () => {
                if(stopped) return
                stopped = true
                wait?.cancel()
                if(wait) this.#waits.delete(wait)
                this.#loops.delete(handle)
                voice?.stop()
            },
        }
        if(stopped) return handle
        if(loop) this.#loops.set(handle, { sing, hush })
        const run = (): void => {
            void this.#sound(path).then(sound => {
                if(!sound || stopped || this.#isDisposed) return
                loaded = sound
                if(!loop || !this.#isSuspended) sing()
            })
        }
        const { delay = 0 } = options
        if(delay > 0 && this.timer){
            const waiting = this.timer.after(delay, () => {
                this.#waits.delete(waiting)
                wait = null
                run()
            })
            wait = waiting
            this.#waits.add(waiting)
        }
        else run()
        return handle
    }

    #sound(path: SoundPath): Promise<Sound|null> {
        const known = this.#sounds.get(path)
        if(known) return known
        const decoded = this.assets.bytes(path).then(bytes => this.port.decode(bytes))
        const loading = decoded.catch((error: unknown) => {
            this.report(`Le son ${path} n'a pas pu être chargé : ${error instanceof Error ? error.message : String(error)}`)
            return null
        })
        this.#sounds.set(path, loading)
        return loading
    }

    #start(sound: Sound, channel: string, options: SoundOptions, loop: boolean): Voice {
        const { settings, port } = this
        const filters = [...settings.filtersOf(channel), ...options.filters ?? []]
        const volume = settings.master * settings.volumeOf(channel) * (options.volume ?? 1)
        return port.play(sound, { volume, stages: filters.map(filter => filter.build(port)), loop })
    }
}
