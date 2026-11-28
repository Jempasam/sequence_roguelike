import * as Family from "../../../battle/mecanic/family"
import type { Action, UnitContext } from "../../../battle/Action"
import { NOTE_COLOR } from "../../../battle/previewColors"
import * as Previews from "../../../battle/preview/Previews"
import { CARTE } from "../../../base/keywords"
import type { Card } from "../../Card"
import { Rarity } from "../../Rarity"

import { ModifierCard } from "../ModifierCard"
import { repeated } from "../tools/sequence"

/** How akin a card of the chain has to be to the one that carries the action to make it play once more. */
const RESONANCE_KINSHIP = 2

/** The cards of the chain of a unit akin enough to a card, the ones that carry the action left out. */
function resonating(ctx: UnitContext, carrier: Card, tree: readonly Card[]): Card[] {
    const others = [...ctx.unit.chain.cards]
    for(const used of [...tree, RESONANCE]){
        const at = others.indexOf(used)
        if(at >= 0) others.splice(at, 1)
    }
    return Family.kinOf(others, carrier, RESONANCE_KINSHIP)
}

/** An action played once more for each card of the chain akin to the one that carries it. */
function resounding(action: Action, tree: readonly Card[]): Action {
    const carrier = tree[tree.length - 1]
    if(!carrier) return action
    return {
        use: ctx => repeated(action, 1 + resonating(ctx, carrier, tree).length).use(ctx),
        preview: ctx => {
            const shown = action.preview(ctx)
            const times = 1 + resonating(ctx, carrier, tree).length
            return Previews.still(shown.pose, ...shown.indicators, Previews.label(ctx.pose.position, `× ${times}`, NOTE_COLOR))
        },
    }
}

export const RESONANCE: ModifierCard = new ModifierCard("Résonance", [
    "Joue l'action, puis la rejoue une fois par autre ", CARTE, " de ta chaîne ", ...Family.kinText(RESONANCE_KINSHIP),
    " avec la carte qui la porte.",
], Rarity.EPIC, resounding)
