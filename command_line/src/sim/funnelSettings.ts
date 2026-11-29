import {
    FUNNEL_DEFAULTS,
    SIGNALS,
} from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import type { FunnelParameters, Signal } from "@game/core-src/games/mecard/sim/ai/subs/funnel/FunnelParameters"
import { TURN_VARIANT_NAMES } from "@game/core-src/games/mecard/sim/ai/subs/funnel/turnVariants"
import type { TurnVariantName } from "@game/core-src/games/mecard/sim/ai/subs/funnel/turnVariants"

import { UsageError } from "./errors"

/** The settings that count candidates: an integer from 1, or `inf`. */
const COUNTS = [
    "nbCardCanBeGood", "nbChainIsValid", "nbChainCanBeGood", "nbChainSeemsGood", "nbChainIsGood",
    "nbChainCanBeGoodPerCardSet", "nbChainSeemsGoodPerSequence",
] as const

const SETTINGS = [...COUNTS, "turnVariants", "positions", "guessDepth", "weights.<signal>"]

function isCount(name: string): name is typeof COUNTS[number] {
    return (COUNTS as readonly string[]).includes(name)
}

/**
 * The parameters of a funnel AI changed by what is written between its parentheses:
 * `nbChainSeemsGood:20;turnVariants:enemy+back;weights.foeDamage:2`.
 *
 * @param base - What the AI of that name is set to without them.
 * @param option - How an error names where the text came from.
 * @throws {@link UsageError} On a setting that does not exist or a value it cannot take.
 */
export function funnelParameters(
    text: string, base: Partial<FunnelParameters>, option: string,
): FunnelParameters {
    let parameters: FunnelParameters = { ...FUNNEL_DEFAULTS, ...base }
    for(const item of text.split(";").map(each => each.trim()).filter(each => each !== "")){
        const colon = item.indexOf(":")
        const name = item.slice(0, colon).trim()
        const value = item.slice(colon + 1).trim()
        const refuse = (expected: string): never => {
            throw new UsageError(`${option} : « ${item} » : ${expected}.`)
        }
        if(colon < 0) refuse("réglage attendu sous la forme nom:valeur")
        if(isCount(name)){
            const count = value === "inf" ? Infinity : Number(value)
            if(count !== Infinity && !(Number.isInteger(count) && count >= 1)) refuse("entier à partir de 1, ou inf")
            parameters = { ...parameters, [name]: count }
        }
        else if(name === "turnVariants"){
            const names = value.split("+").map(each => each.trim())
            const unknown = names.find(each => !(TURN_VARIANT_NAMES as readonly string[]).includes(each))
            if(unknown !== undefined) refuse(`rotations parmi ${TURN_VARIANT_NAMES.join(", ")}, jointes par +`)
            parameters = { ...parameters, turnVariants: names as TurnVariantName[] }
        }
        else if(name === "positions"){
            if(value !== "start" && value !== "simulated") refuse("start ou simulated")
            parameters = { ...parameters, positions: value as FunnelParameters["positions"] }
        }
        else if(name === "guessDepth"){
            const depth = Number(value)
            if(value === "" || !(Number.isInteger(depth) && depth >= 0)) refuse("entier à partir de 0")
            parameters = { ...parameters, guessDepth: depth }
        }
        else if(name.startsWith("weights.")){
            const signal = name.slice("weights.".length)
            if(!(SIGNALS as readonly string[]).includes(signal)) refuse(`signal parmi ${SIGNALS.join(", ")}`)
            const weight = Number(value)
            if(value === "" || !Number.isFinite(weight)) refuse("nombre attendu")
            parameters = { ...parameters, weights: { ...parameters.weights, [signal as Signal]: weight } }
        }
        else refuse(`réglages possibles : ${SETTINGS.join(", ")}`)
    }
    return parameters
}
