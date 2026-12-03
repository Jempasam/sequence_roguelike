import {
    DARK_LORD, GARRISON_GOBLIN, IRON_KNIGHT, MIND_CONTROLLER, SHIELD_GUARD, SNIPER, THORN_TANK,
} from "../../catalog/monsters"
import { Vector2 } from "../../base/Vector2"
import { WALL } from "../../catalog/hazards"
import { AGGRESSION, BATTLE, BOSS, ELITE } from "../../fight/fights"
import { KNIGHT_KIT, DUELIST_KIT } from "../../catalog/kits"
import { COURTYARD, RAMPART_WALK, THRONE_ROOM } from "../../catalog/arenas"
import { designed, designedKits, layAt, put } from "./designed"

/** The fights of the castle: guards and knights, a dark lord at the end. */
export const CASTLE_FIGHTS = [
    designedKits({
        category: AGGRESSION, layers: [4, 9], name: "Duel de chevaliers",
        arenas: [COURTYARD],
        description: "Un chevalier et un duelliste te défient.",
        kits: [KNIGHT_KIT, DUELIST_KIT],
    }),
    designed({
        category: BATTLE, layers: [0, 4], name: "Gardes du pont-levis",
        arenas: [COURTYARD],
        description: "Deux gardes au bouclier qui barrent le passage, un gobelin de garnison qui pose une tourelle.",
        populate: stage => {
            put(stage, SHIELD_GUARD, 2, 1)
            put(stage, SHIELD_GUARD, 4, 1)
            put(stage, GARRISON_GOBLIN, 3, 0)
        },
    }),
    designed({
        category: BATTLE, layers: [0, 5], name: "Le sniper des remparts",
        arenas: [RAMPART_WALK],
        hazards: [
            layAt(WALL, 7, 4.5, Vector2.DOWN),
        ],
        description: "Un sniper sur le rempart, un garde et deux gobelins de garnison pour le couvrir.",
        populate: stage => {
            put(stage, SNIPER, 3, 0)
            put(stage, SHIELD_GUARD, 3, 1)
            put(stage, GARRISON_GOBLIN, 1, 1)
            put(stage, GARRISON_GOBLIN, 5, 1)
        },
    }),
    designed({
        category: BATTLE, layers: [2, 8], name: "La cour d'honneur",
        arenas: [COURTYARD],
        description: "Des gardes tiennent la grande cour, un sniper les couvre depuis le fond.",
        populate: stage => {
            put(stage, SHIELD_GUARD, 2, 1)
            put(stage, SHIELD_GUARD, 4, 1)
            put(stage, SNIPER, 3, 0)
            put(stage, GARRISON_GOBLIN, 1, 0)
            if(stage.level >= 2) put(stage, IRON_KNIGHT, 3, 1)
        },
    }),
    designed({
        category: BATTLE, layers: [3, 7], name: "Ronde des chevaliers",
        arenas: [COURTYARD, THRONE_ROOM, RAMPART_WALK],
        description: "Deux chevaliers de fer en tête, un tank épineux et un sniper derrière.",
        populate: stage => {
            put(stage, IRON_KNIGHT, 2, 1)
            put(stage, IRON_KNIGHT, 4, 1)
            put(stage, THORN_TANK, 3, 0)
            put(stage, SNIPER, 1, 0)
            put(stage, GARRISON_GOBLIN, 5, 0)
        },
    }),
    designed({
        category: BATTLE, layers: [6, 9], name: "Salle du trône",
        arenas: [THRONE_ROOM],
        description: "Chevaliers et gardes en haie, un contrôleur mental qui retourne les alliés, deux snipers.",
        populate: stage => {
            put(stage, IRON_KNIGHT, 1, 1)
            put(stage, SHIELD_GUARD, 3, 1)
            put(stage, IRON_KNIGHT, 5, 1)
            put(stage, MIND_CONTROLLER, 3, 0)
            put(stage, SNIPER, 1, 0)
            put(stage, SNIPER, 5, 0)
        },
    }),
    designed({
        category: ELITE, layers: [4, 9], name: "Les chevaliers du seigneur",
        arenas: [THRONE_ROOM, COURTYARD],
        description: "Trois chevaliers de fer, un tank épineux qui provoque, un contrôleur mental.",
        populate: stage => {
            for(const column of [1, 3, 5]) put(stage, IRON_KNIGHT, column, 1)
            put(stage, THORN_TANK, 3, 0)
            put(stage, MIND_CONTROLLER, 2, 0)
            put(stage, SNIPER, 4, 0)
        },
    }),
    designed({
        category: ELITE, layers: [4, 9], name: "Muraille de boucliers",
        arenas: [THRONE_ROOM, COURTYARD],
        description: "Une muraille de gardes au bouclier, des snipers qui tirent par-dessus.",
        populate: stage => {
            for(const column of [1, 2, 3, 4, 5]) put(stage, SHIELD_GUARD, column, 1)
            put(stage, SNIPER, 2, 0)
            put(stage, SNIPER, 4, 0)
        },
    }),
    designed({
        category: BOSS, layers: [11, 11], name: "Le seigneur noir et sa garde",
        arenas: [THRONE_ROOM],
        description: "Le seigneur noir au centre, des chevaliers qui lui font un rempart, un contrôleur mental.",
        populate: stage => {
            put(stage, DARK_LORD, 3, 0)
            put(stage, IRON_KNIGHT, 2, 1)
            put(stage, IRON_KNIGHT, 4, 1)
            put(stage, MIND_CONTROLLER, 1, 0)
            put(stage, SNIPER, 5, 0)
            put(stage, SHIELD_GUARD, 3, 1)
        },
    }),
]
