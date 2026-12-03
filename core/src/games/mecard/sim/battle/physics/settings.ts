/**
 * How far a moving body goes between two checks of what is in its way, in meters. Small enough for a body
 * never to pass through another between two checks.
 */
export const CAST_STEP = 0.05

/** How finely a body already in contact backs out of it, in meters. */
export const BACK_OUT_STEP = 0.01

/** How far beyond the end of a cast its way is tried, for a body ending it inside the slack, in meters. */
export const LOOK_AHEAD = 1

/** How far apart the points a path goes through stand, in meters. */
export const PATH_CELL = 0.25

/** How far from a point the first cells of a path may stand, in meters: those around it. */
export const PATH_START_REACH = PATH_CELL * 1.5

/** How far short of a point a straight line of a path may stop and still reach it, in meters. */
export const PATH_REACHED = 0.01
