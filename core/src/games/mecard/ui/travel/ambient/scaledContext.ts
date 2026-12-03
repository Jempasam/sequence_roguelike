import type { Area, Point } from "../../../../../engine/math"
import type { AmbientContext } from "./AmbientContext"

/** The steps a scale is rounded to, and the least it may be. */
const SCALE_STEP = 0.5

/** The scale an ambient is drawn at: the nearest half step, so its pixels stay even. */
export function roundedScale(scale: number): number {
    return Math.max(SCALE_STEP, Math.round(scale / SCALE_STEP) * SCALE_STEP)
}

/**
 * The scale the lengths and positions of a space follow: its own one, not rounded, so what is placed stays
 * on its spot through a zoom. The rounded one when it has none.
 */
export function placingScale(context: AmbientContext): number {
    return context.scale > 0 ? context.scale : roundedScale(context.scale)
}

/**
 * A space as the effects see it: every position read from its origin, and every length and position divided
 * by its scale. What they draw is then put back, so it follows the view and their sizes, speeds and margins
 * follow the scale without knowing either.
 */
export function scaledContext(context: AmbientContext): AmbientContext {
    const shrunk = (length: number): number => length / placingScale(context)
    const down = ({ x, y }: Point): Point => {
        const origin = context.origin()
        return { x: shrunk(x - origin.x), y: shrunk(y - origin.y) }
    }
    const downArea = (area: Area): Area => {
        return { ...down(area), width: shrunk(area.width), height: shrunk(area.height) }
    }
    return {
        alpha: context.alpha,
        additive: context.additive,
        random: context.random,
        get scale(){ return roundedScale(context.scale) },
        enabled: () => context.enabled(),
        settled: () => context.settled(),
        scene: () => context.scene(),
        outdoors: () => context.outdoors(),
        openEdges: () => context.openEdges(),
        floor: () => context.floor(),
        sprite: visual => context.sprite(visual),
        coin: () => context.coin(),
        units: () => context.units().map(each => {
            return { ...each, position: down(each.position), head: down(each.head) }
        }),
        places: () => context.places().map(each => ({ ...each, position: down(each.position) })),
        origin: () => ({ x: 0, y: 0 }),
        bounds: () => downArea(context.bounds()),
        area: () => downArea(context.area()),
        heroPosition: () => {
            const position = context.heroPosition()
            return position ? down(position) : null
        },
    }
}
