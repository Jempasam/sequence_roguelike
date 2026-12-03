import { RELIEFS } from "./arenaReliefs"

/** How a decoration is laid: standing as a billboard, or lying flat on the ground. */
export type DecorPose = "stand"|"flat"

/** A picture sown at random over a zone of an arena in relief. */
export interface DecorStyle {
    /** Its picture, by its key under `mecard/arena/`. */
    readonly image: string

    /** How many of them lie on a square meter of the zone, on average. */
    readonly density: number

    readonly pose: DecorPose

    /** How far from the edge of its zone it stays, in meters. */
    readonly margin: number

    /** The least and the most it is scaled by. */
    readonly sizes: readonly [number, number]
}

/** A large picture standing around an arena in relief or in one of its holes, giving it a sense of place. */
export interface LandmarkStyle {
    /** Its picture, by its key under `mecard/arena/`. */
    readonly image: string

    /** The picture lying flat at its foot, by its key, none for none. */
    readonly foot: string|null

    /** The radius of the ground it takes, in meters. */
    readonly radius: number

    /** The most of them an arena shows, around it or in its holes. */
    readonly most: number
}

/** How a zone of an arena in relief looks. Its pictures, keys under `mecard/arena/`, repeat every meter. */
export interface ZoneStyle {
    /** The picture of its top. */
    readonly top: string

    /** The picture of its vertical sides. */
    readonly side: string

    /** A band laid along its edge, when it is the higher of the two zones there, none for none. */
    readonly rim: string|null

    /** How high it stands over the floor, in meters: positive for a wall, negative for water or a void. */
    readonly height: number

    readonly decors: readonly DecorStyle[]

    /** The landmarks that may stand in it, none on a floor. */
    readonly landmarks: readonly LandmarkStyle[]
}

/** An arena in relief: its floor, what lies around it, and what stands in its holes. */
export interface ReliefStyle {
    readonly kind: "relief"
    readonly floor: ZoneStyle
    readonly outside: ZoneStyle
    readonly hole: ZoneStyle
}

/** An arena cut flat from one picture of blocks, see `raw_assets/mecard/arena/ARENA.md`. */
export interface SheetStyle {
    readonly kind: "sheet"

    /** The picture, by its key under `mecard/arena/`. */
    readonly picture: string
}

export type ArenaStyle = ReliefStyle|SheetStyle

const sheet = (picture: string): SheetStyle => ({ kind: "sheet", picture })

/**
 * Every look an arena may name, by the key of its visual: each theme in relief under its key, and flat, as
 * the sheet of blocks of `scripts/arenaArt/themes.mjs`, under that key followed by `-2d`.
 */
export const ARENA_STYLES: Readonly<Record<string, ArenaStyle>> = {
    ...RELIEFS,
    ...Object.fromEntries(Object.keys(RELIEFS).map(theme => [`${theme}-2d`, sheet(theme)])),
}

/**
 * The look a key names.
 *
 * @throws {@link Error} When no look has that key.
 */
export function arenaStyle(key: string): ArenaStyle {
    if(!Object.hasOwn(ARENA_STYLES, key)){
        throw new Error(`No arena look is named "${key}": add it to ui/look/arenaStyles.ts.`)
    }
    return ARENA_STYLES[key]
}

/** The keys, under `mecard/arena/`, of every picture a look is drawn with. */
export function picturesOf(style: ArenaStyle): string[] {
    if(style.kind === "sheet") return [style.picture]
    const zones = [style.floor, style.outside, style.hole]
    return [...new Set(zones.flatMap(zone => [
        zone.top, zone.side, ...zone.rim === null ? [] : [zone.rim], ...zone.decors.map(each => each.image),
        ...zone.landmarks.flatMap(each => [each.image, ...each.foot === null ? [] : [each.foot]]),
    ]))]
}
