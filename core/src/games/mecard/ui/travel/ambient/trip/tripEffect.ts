import type { FloorType } from "../../../../sim/floor/Floor"
import type { AmbientContext } from "../AmbientContext"
import { AmbientEffect } from "../AmbientEffect"
import type { AmbientCategory } from "../AmbientEffect"
import { matchesTags } from "../tags"
import type { FloorTag } from "../tags"
import type { Cast } from "./Cast"
import type { Itinerary } from "./Itinerary"
import { lengthOf } from "./Route"
import type { Traveler } from "./Traveler"

/** The shortest and the longest time of a trip, in seconds. */
const LEAST = 4
const MOST = 16

/** What makes an effect of a trip. */
export interface TripSpec {
    readonly id: string

    readonly category: AmbientCategory

    /** Where the trip starts and ends. */
    readonly itinerary: Itinerary

    /** Who makes it. */
    readonly cast: Cast

    /** What makes it, and how it goes. */
    readonly traveler: Traveler

    /** Seconds to wait after its end before another of it. */
    readonly spacing: number

    /** How likely it is, relative to the other playable ones. */
    readonly weight: number|((context: AmbientContext) => number)

    /** The floors it plays on, any by default. */
    readonly floors?: readonly FloorType[]

    /** The words of a floor, one of which it needs: any floor by default. */
    readonly needs?: readonly FloorTag[]

    /** The words of a floor it cannot stand: none by default. */
    readonly without?: readonly FloorTag[]

    /** Does it need the open air? */
    readonly outdoors?: boolean
}

/** The effect of a trip: a traveler goes along the way an itinerary draws, led by the cast. */
export function tripEffect(spec: TripSpec): AmbientEffect {
    const { itinerary, cast, traveler } = spec
    return new AmbientEffect({
        id: spec.id,
        category: spec.category,
        spacing: spec.spacing,
        stackable: false,
        isPlayable: context => {
            if(spec.floors && !spec.floors.includes(context.floor())) return false
            if(!matchesTags(context.floor(), spec.needs, spec.without)) return false
            if(spec.outdoors && !context.outdoors()) return false
            return itinerary.playable(context)
        },
        weight: context => typeof spec.weight === "number" ? spec.weight : spec.weight(context),
        effect: {
            create(context){
                const leg = itinerary.draw(context)
                if(!leg) return null
                const anchor = leg.from.place ? leg.from : leg.to.place ? leg.to : null
                const sprites = cast(context, anchor)
                if(!sprites) return null
                const path = leg.route({
                    from: leg.from.position,
                    to: leg.to.position,
                    random: context.random,
                    bounds: context.bounds(),
                })
                const duration = Math.min(MOST, Math.max(LEAST, lengthOf(path) / traveler.speed))
                return traveler.start(context, { sprites, path, duration, puff: leg.to.place !== null })
            },
        },
    })
}
