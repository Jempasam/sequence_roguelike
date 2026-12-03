/** The distances that separate the levels of detail, and how much a level resists being left. */
export interface LodConfig {
    /**
     * The distance, in metres, up to which each level but the last holds, from the finest: `[80, 160]` makes
     * three levels, the first up to 80 m, the second up to 160 m, the third beyond.
     */
    readonly distances: readonly number[]

    /** How far past a limit the distance goes before the level changes, in metres. */
    readonly hysteresis: number
}

/**
 * The level of detail of something at a distance from the eye: 0 the finest, one more at each limit crossed.
 *
 * @remarks
 * Pure, so the choice is testable. The hysteresis makes the limits two-fold: a level is left only once the
 * distance is past its limit by the margin, in either direction, so something standing on a limit does not
 * flicker between two levels.
 *
 * @param distance - The distance now, in metres.
 * @param current - The level it has now, or `null` for something that has none yet, which gets the plain one.
 */
export function selectLod(distance: number, current: number | null, config: LodConfig): number {
    const { distances, hysteresis } = config
    const levels = distances.length
    if(current === null || current < 0 || current > levels){
        let level = 0
        while(level < levels && distance > distances[level]) level++
        return level
    }
    let level = current
    while(level < levels && distance > distances[level] + hysteresis) level++
    while(level > 0 && distance < distances[level - 1] - hysteresis) level--
    return level
}
