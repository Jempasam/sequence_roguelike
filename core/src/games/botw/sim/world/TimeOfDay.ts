/** The light of a moment of the day: colors as red, green and blue from 0 to 1, and the way to the sun. */
export interface Sky {
    /** The unit direction toward the sun, or toward the moon at night, `z` up. */
    sun: [number, number, number]

    /** The unit direction toward the sun itself, below the horizon at night. */
    solar: [number, number, number]

    sunColor: [number, number, number]
    skyColor: [number, number, number]
    groundColor: [number, number, number]

    /** The mean color of the horizon. */
    fogColor: [number, number, number]
}

/** How long a whole day lasts, in seconds of play, by default. */
export const DAY_SECONDS = 600

/** A look of the sky at an hour. */
interface Key {
    readonly hour: number
    readonly sunColor: readonly [number, number, number]
    readonly skyColor: readonly [number, number, number]
    readonly groundColor: readonly [number, number, number]
    readonly fogColor: readonly [number, number, number]
}

const NIGHT: Omit<Key, "hour"> = {
    sunColor: [0.12, 0.16, 0.32], skyColor: [0.06, 0.08, 0.18],
    groundColor: [0.03, 0.03, 0.06], fogColor: [0.05, 0.07, 0.14],
}
const DAWN: Omit<Key, "hour"> = {
    sunColor: [1, 0.55, 0.3], skyColor: [0.5, 0.45, 0.6],
    groundColor: [0.25, 0.2, 0.2], fogColor: [0.92, 0.62, 0.48],
}
const DAY: Omit<Key, "hour"> = {
    sunColor: [1, 0.93, 0.78], skyColor: [0.42, 0.55, 0.78],
    groundColor: [0.28, 0.25, 0.2], fogColor: [0.74, 0.84, 0.94],
}
const DUSK: Omit<Key, "hour"> = {
    sunColor: [1, 0.45, 0.2], skyColor: [0.5, 0.38, 0.55],
    groundColor: [0.22, 0.17, 0.17], fogColor: [0.88, 0.5, 0.38],
}

/** The looks the sky goes through, from midnight to midnight: the last repeats the first. */
const KEYS: readonly Key[] = [
    { hour: 0, ...NIGHT }, { hour: 5, ...NIGHT }, { hour: 6.5, ...DAWN }, { hour: 8.5, ...DAY },
    { hour: 17, ...DAY }, { hour: 18.5, ...DUSK }, { hour: 20, ...NIGHT }, { hour: 24, ...NIGHT },
]

/** The sun rises at this hour and sets at the other. */
export const SUNRISE = 6
export const SUNSET = 18

/** The hour a journey starts at, and the one the day is set back to: the morning. */
export const MORNING = 9

/**
 * The time of day, which turns the light of the world.
 *
 * @remarks
 * The hour goes from 0 to 24 and wraps. The sun rises in the east, `+x`, at 6 and sets in the west at 18,
 * leaning a little to the south, `+y`. Between sunset and sunrise the light comes from a moon opposite the
 * sun, dim and blue.
 */
export class TimeOfDay {

    /** The hour, from 0 included to 24 excluded. */
    public hour: number

    /** How many seconds a whole day lasts. */
    public readonly daySeconds: number

    constructor(hour = MORNING, daySeconds = DAY_SECONDS){
        if(!(daySeconds > 0)) throw new Error(`A day lasts a positive time, not ${daySeconds}.`)
        this.hour = wrapHour(hour)
        this.daySeconds = daySeconds
    }


    /** Let some time pass, in seconds, scaled by `speed`. */
    public advance(dt: number, speed = 1): void {
        this.hour = wrapHour(this.hour + dt * speed * 24 / this.daySeconds)
    }

    /** Is the sun above the horizon? */
    public get isDay(): boolean {
        return this.hour >= SUNRISE && this.hour < SUNSET
    }

    /** The light now, in `out`. */
    public skyInto(out: Sky): Sky {
        const { hour } = this
        let next = 1
        while(KEYS[next].hour < hour) next++
        const a = KEYS[next - 1]
        const b = KEYS[next]
        const t = (hour - a.hour) / (b.hour - a.hour)
        mix(a.sunColor, b.sunColor, t, out.sunColor)
        mix(a.skyColor, b.skyColor, t, out.skyColor)
        mix(a.groundColor, b.groundColor, t, out.groundColor)
        mix(a.fogColor, b.fogColor, t, out.fogColor)
        // The angle of the sun above the horizon: 0 at sunrise, π/2 at noon, π at sunset. Past π it is the
        // moon, a half turn behind, rising as the night goes.
        const angle = (hour - SUNRISE) / (SUNSET - SUNRISE) * Math.PI
        const turn = this.isDay ? angle : angle - Math.PI
        const x = Math.cos(turn)
        const z = Math.max(0.12, Math.sin(turn))
        const length = Math.hypot(x, 0.35, z)
        out.sun = [x / length, 0.35 / length, z / length]
        const height = Math.sin(angle)
        const reach = Math.hypot(Math.cos(angle), 0.35, height)
        out.solar = [Math.cos(angle) / reach, 0.35 / reach, height / reach]
        return out
    }
}

/** A sky to be filled by {@link TimeOfDay.skyInto}. */
export function emptySky(): Sky {
    return {
        sun: [0, 0, 1], solar: [0, 0, 1], sunColor: [1, 1, 1], skyColor: [1, 1, 1], groundColor: [1, 1, 1],
        fogColor: [1, 1, 1],
    }
}

/** An hour brought into 0 to 24. */
function wrapHour(hour: number): number {
    return ((hour % 24) + 24) % 24
}

function mix(
    a: readonly [number, number, number], b: readonly [number, number, number], t: number,
    out: [number, number, number],
): void {
    for(let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * t
}
