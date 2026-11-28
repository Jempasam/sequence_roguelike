import { BATTLE_ROUND, DISTANCE, UNIT } from "../../../base/keywords"
import { DamageType } from "../../../battle/DamageType"
import * as Pushing from "../../../battle/mecanic/push"
import { VIOLENT_PUSH } from "../../../battle/mecanic/push/keyword"
import { PUSH_DAMAGE } from "../../../battle/mecanic/push/shove"
import { CRACKED } from "../../../status/subs/Crack"
import { HEAVY } from "../../../status/subs/Heaviness"
import { IRON_SHIELD_SHOVE, IRON_SHIELDED } from "../../../status/subs/IronShield"
import { UNIT_RADIUS } from "../../../battle/Unit"
import { Rarity } from "../../Rarity"

import { ActionCard } from "../ActionCard"
import { onFirstAhead, onSelf } from "../tools/targeting"

/** How many rounds the crack of a kneecap blow lasts. */
const KNEECAP_ROUNDS = 2

/** How far a kneecap blow shoves the unit it cracks, in meters. */
const KNEECAP_SHOVE = 1

/** The reach of a kneecap blow: a dagger's segment ahead. */
const KNEECAP_LENGTH = 1.1 - UNIT_RADIUS
const KNEECAP_WIDTH = 0.4

/** How many rounds an iron shield card lasts. */
const IRON_SHIELD_ROUNDS = 1

/** How many rounds of heaviness a heavyweight gives. */
const HEAVY_ROUNDS = 2

export const KNEECAP = new ActionCard("Brise-genou", [
    "La première ", UNIT, " touchée sur ", KNEECAP_LENGTH, " ", DISTANCE, " gagne ", KNEECAP_ROUNDS, " ", BATTLE_ROUND.as("rounds"),
    " de ", CRACKED, ", puis est ", VIOLENT_PUSH.as("poussée violemment"), " de ", KNEECAP_SHOVE, " ", DISTANCE,
    ". Choc : ", PUSH_DAMAGE, " ", DamageType.PHYSICAL, ".",
], Rarity.RARE, onFirstAhead(KNEECAP_LENGTH, KNEECAP_WIDTH, (battle, unit, target) => {
    battle.applyStatus(target, CRACKED, KNEECAP_ROUNDS)
    Pushing.shoveViolently({
        battle, by: unit, target, direction: unit.direction, distance: KNEECAP_SHOVE, damage: PUSH_DAMAGE,
    })
}, "fêlée"))

export const IRON_SHIELD_CARD = new ActionCard("Bouclier de Fer", [
    "Gagne ", IRON_SHIELD_ROUNDS, " ", BATTLE_ROUND, " de ", IRON_SHIELDED, " : une ", UNIT, " qui te blesse est ",
    VIOLENT_PUSH.as("poussée violemment"), " de ", IRON_SHIELD_SHOVE, " ", DISTANCE, ", loin de toi.",
], Rarity.RARE, onSelf((battle, unit) => battle.applyStatus(unit, IRON_SHIELDED, IRON_SHIELD_ROUNDS), "bouclier de fer"))

export const HEAVYWEIGHT = new ActionCard("Poids lourd", [
    "Gagne ", HEAVY_ROUNDS, " ", BATTLE_ROUND.as("rounds"), " de ", HEAVY, " : tes ", VIOLENT_PUSH.as("poussées violentes"),
    " vont plus loin.",
], Rarity.RARE, onSelf((battle, unit) => battle.applyStatus(unit, HEAVY, HEAVY_ROUNDS), "poids lourd"))
