import type { SoundPath } from "../../../../engine/audio"
import type { Cue } from "./Cue"

/** How loud the sound of an ambient effect is: a hint, as the ambient is a background. */
export const AMBIENT_VOLUME = 0.6

/** The sound of an ambient file, among those of the folder of the ambient sounds. */
function ambientCue(file: string): Cue {
    return { path: `mecard/sounds/ambient_sounds/${file}.ogg` as SoundPath, volume: AMBIENT_VOLUME }
}

/**
 * The files of the ambient sounds that exist. A file tells what it is played for by its end: `-in` when the
 * effect starts, which is what no end means too, `-loop` all along it, and `-out` when it ends.
 * The effects of the backdrop have none: they start every few seconds, and their sound would never stop.
 */
export const OWN_SOUNDS: readonly string[] = [
    "aurora", "aurora-loop", "avalanche", "bat-cloud-loop", "bats-loop", "bird-flock-loop", "blizzard-loop",
    "blizzard-out", "boat-fisher-loop", "boat-fisher-out", "boat-loop", "boss-eye", "butterflies",
    "campfire-loop", "campfire-out", "card-rain-loop", "cave-tremor", "cave-tremor-loop", "cave-tremor-out",
    "chimney-smoke-loop", "cloud-shadow-loop", "coin-magpie", "coin-toss", "cold-breath", "comet-loop",
    "constellation", "crows", "curious-butterfly", "dark-eyes", "defeated-ghost-loop", "defeated-ghost-out",
    "dozing-loop", "dozing-out", "dragon-shadow", "dragon-shadow-loop", "eclipse", "eclipse-loop",
    "eclipse-out", "embers", "explosion", "fallback-enter-loop", "fallback-enter-out",
    "fallback-group-enter-loop", "fallback-group-enter-out", "fallback-group-leave-loop",
    "fallback-group-swap-loop", "fallback-leave", "fallback-leave-loop", "fallback-stroll-loop",
    "fallback-swap-loop", "fire-rain-loop", "fireflies",
    "firefly-relay", "fireworks", "flame-pillar", "flies-loop", "footfall-puffs", "footprints",
    "giant-bubbles-loop", "giant-monster-shadow-loop", "giant-monster-shadow-out", "gust", "hail-loop",
    "hail-out", "head-lamp", "head-lamp-loop", "head-lamp-out", "item-eject", "juggling", "last-heart-soul",
    "lava-geyser", "leaping-fish", "leaping-frogs", "lightning", "lost-coin", "marsh-burst", "meteor-shower",
    "meteorite", "mine-cart-loop", "mine-cart-out", "party-chatter-loop", "perching-bird", "pet-pat",
    "petal-storm-loop", "petal-storm-out", "rain-loop", "rain-out", "rain-splashes", "rockfall", "sea-spout",
    "seagulls", "shooting-star", "shy-wisp", "sky-lanterns", "sky-lanterns-loop", "sky-whale",
    "sky-whale-loop", "sky-whale-out", "snow-cap", "snow-geese-loop", "spectre-rise", "steam-vent-loop",
    "steam-vent-out", "usable-eject", "volcano-smoke-loop", "weary-sweat-loop", "whirl-loop",
    "whistling-hero", "wisps", "witch-flight", "witch-flight-loop",
]

/** A sound of the way travellers go, with the words of an id that tell it. */
interface WayFallback {
    readonly file: string
    readonly words: readonly string[]
}

/**
 * The sounds of the ways a traveller alone goes, each with the words of an id that tell it: the effects of
 * the traffic have none of their own, they are heard by how they walk. The first that has a word of the id
 * is the one.
 */
const SOLO_FALLBACKS: readonly WayFallback[] = [
    { file: "fallback-stroll", words: ["stroll"] },
    { file: "fallback-leave", words: ["leave", "out"] },
    { file: "fallback-enter", words: ["enter", "in"] },
    { file: "fallback-swap", words: ["swap", "between", "edge"] },
]

/** The same for a group, which does not stroll: a patter of several steps instead of one traveller's. */
const GROUP_FALLBACKS: readonly WayFallback[] = [
    { file: "fallback-group-leave", words: ["leave", "out"] },
    { file: "fallback-group-enter", words: ["enter", "in"] },
    { file: "fallback-group-swap", words: ["swap", "between", "edge"] },
]

/** The words of an id that tell a group: a party, or a queue. */
const GROUP_WORDS: readonly string[] = ["party", "queue"]

/** What an ambient effect is heard by as it starts, all along it and as it ends: each none when silent. */
export interface AmbientSounds {
    readonly start: Cue|null
    readonly loop: Cue|null
    readonly end: Cue|null
}

/** The files of a name among the ambient sounds, by what each is played for. */
function soundsNamed(name: string): AmbientSounds {
    const find = (file: string): Cue|null => OWN_SOUNDS.includes(file) ? ambientCue(file) : null
    return {
        start: find(name) ?? find(`${name}-in`),
        loop: find(`${name}-loop`),
        end: find(`${name}-out`),
    }
}

/** Whether there is a sound at all. */
function isHeard({ start, loop, end }: AmbientSounds): boolean {
    return start !== null || loop !== null || end !== null
}

/** Every sound of the ambient effects, for loading them. */
export const AMBIENT_CUES: readonly Cue[] = OWN_SOUNDS.map(ambientCue)

/**
 * The sounds of an ambient effect, from its id: those named for it if it has any, else those of the way its
 * id says it goes, for a group if its id says it is one, else for a traveller alone. All none when it has
 * neither, so it is silent.
 *
 * @remarks
 * The files of an id are looked for by the id, never by cutting a name: `tavern-party-in` is the id of an
 * effect, not the start of `tavern-party`.
 */
export function soundsOfAmbient(id: string): AmbientSounds {
    const own = soundsNamed(id)
    if(isHeard(own)) return own
    const words = id.split("-")
    const fallbacks = words.some(word => GROUP_WORDS.includes(word)) ? GROUP_FALLBACKS : SOLO_FALLBACKS
    const way = fallbacks.find(({ words: wanted }) => words.some(word => wanted.includes(word)))
    return way ? soundsNamed(way.file) : own
}
