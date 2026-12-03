import { BULL, ELF_ARCHER, ELF_ASSASSIN, GOBLIN_RIDER, HUNTER, TROLL } from "../../catalog/monsters"
import { BUSH, ROCK_BLOCK, TREE } from "../../catalog/hazards"
import { AGGRESSION, BATTLE, BOSS, ELITE } from "../../fight/fights"
import { HUNTER_KIT, DRUID_KIT, TAXIDERMIST_KIT } from "../../catalog/kits"
import { CLEARING, TRUNK_CIRCLE, WINDING_PATH } from "../../catalog/arenas"
import { designed, designedKits, lay, put } from "./designed"

/** The fights of the forest: hunters and fast blades, a troll at the end. */
export const FOREST_FIGHTS = [
    designedKits({
        category: AGGRESSION, layers: [4, 9], name: "Chasseurs de la forêt",
        arenas: [CLEARING, TRUNK_CIRCLE],
        description: "Un chasseur et un druide te prennent pour leur gibier.",
        kits: [HUNTER_KIT, DRUID_KIT],
    }),
    designedKits({
        category: AGGRESSION, layers: [3, 8], name: "Naturalistes de la forêt",
        arenas: [CLEARING, TRUNK_CIRCLE],
        hazards: [lay(BUSH, 4, 3)],
        description: "Un taxidermiste et un druide empaillent tout ce qui bouge.",
        kits: [TAXIDERMIST_KIT, DRUID_KIT],
    }),
    designed({
        category: BATTLE, layers: [0, 4], name: "Chasseurs à l'affût",
        arenas: [WINDING_PATH, TRUNK_CIRCLE],
        hazards: [
            lay(TREE, 1, 3),
            lay(BUSH, 3, 4),
        ],
        description: "Deux chasseurs embusqués derrière un archer elfe.",
        populate: stage => {
            put(stage, HUNTER, 2, 1)
            put(stage, HUNTER, 4, 1)
            put(stage, ELF_ARCHER, 3, 0)
            if(stage.level >= 2) put(stage, ELF_ASSASSIN, 3, 1)
        },
    }),
    designed({
        category: BATTLE, layers: [0, 5], name: "Cavaliers gobelins",
        arenas: [CLEARING],
        hazards: [
            lay(TREE, 2, 3),
            lay(BUSH, 4, 3),
            lay(BUSH, 1, 4),
        ],
        description: "Une charge de gobelins cavaliers.",
        populate: stage => {
            put(stage, GOBLIN_RIDER, 2, 1)
            put(stage, GOBLIN_RIDER, 4, 1)
            put(stage, HUNTER, 3, 0)
            if(stage.level >= 2) put(stage, GOBLIN_RIDER, 3, 1)
        },
    }),
    designed({
        category: BATTLE, layers: [2, 8], name: "La clairière tordue",
        arenas: [CLEARING],
        hazards: [lay(BUSH, 5, 4)],
        description: "Une clairière toute en courbes autour d'une mare, des chasseurs à l'orée.",
        populate: stage => {
            put(stage, ELF_ARCHER, 1, 0)
            put(stage, HUNTER, 5, 0)
            put(stage, GOBLIN_RIDER, 3, 1)
            put(stage, ELF_ASSASSIN, 4, 1)
            if(stage.level >= 2) put(stage, BULL, 2, 1)
        },
    }),
    designed({
        category: BATTLE, layers: [3, 7], name: "Le taureau et les assassins",
        arenas: [CLEARING, TRUNK_CIRCLE, WINDING_PATH],
        hazards: [lay(TREE, 3, 4)],
        description: "Un taureau qui charge en tête, deux assassins elfes dans son sillage.",
        populate: stage => {
            put(stage, BULL, 3, 1)
            put(stage, ELF_ASSASSIN, 1, 1)
            put(stage, ELF_ASSASSIN, 5, 1)
            put(stage, ELF_ARCHER, 2, 0)
            put(stage, HUNTER, 4, 0)
        },
    }),
    designed({
        category: BATTLE, layers: [6, 9], name: "Battue",
        arenas: [CLEARING, TRUNK_CIRCLE, WINDING_PATH],
        hazards: [
            lay(BUSH, 3, 3),
            lay(BUSH, 0.5, 4),
        ],
        description: "Toute une battue : chasseurs et archers elfes en arc, un taureau au milieu.",
        populate: stage => {
            put(stage, BULL, 3, 1)
            put(stage, HUNTER, 1, 0)
            put(stage, HUNTER, 5, 0)
            put(stage, ELF_ARCHER, 2, 0)
            put(stage, ELF_ARCHER, 4, 0)
            put(stage, GOBLIN_RIDER, 2, 1)
            put(stage, GOBLIN_RIDER, 4, 1)
        },
    }),
    designed({
        category: ELITE, layers: [4, 9], name: "Troupeau de taureaux",
        arenas: [CLEARING, TRUNK_CIRCLE],
        hazards: [
            lay(ROCK_BLOCK, 2, 3),
            lay(BUSH, 3, 4),
        ],
        description: "Trois taureaux de front, des chasseurs pour viser le plus robuste.",
        populate: stage => {
            for(const column of [1, 3, 5]) put(stage, BULL, column, 1)
            put(stage, HUNTER, 2, 0)
            put(stage, HUNTER, 4, 0)
            if(stage.level >= 2) put(stage, ELF_ARCHER, 3, 0)
        },
    }),
    designed({
        category: ELITE, layers: [4, 9], name: "Meute d'assassins",
        arenas: [CLEARING, TRUNK_CIRCLE],
        hazards: [
            lay(BUSH, 3, 3),
        ],
        description: "Des assassins elfes partout, des cavaliers pour les couvrir.",
        populate: stage => {
            for(const column of [1, 3, 5]) put(stage, ELF_ASSASSIN, column, 1)
            put(stage, GOBLIN_RIDER, 2, 0)
            put(stage, GOBLIN_RIDER, 4, 0)
            put(stage, ELF_ARCHER, 3, 0)
        },
    }),
    designed({
        category: BOSS, layers: [11, 11], name: "Le troll et ses chasseurs",
        arenas: [CLEARING],
        hazards: [
            lay(TREE, 1, 3),
            lay(TREE, 5, 3),
            lay(BUSH, 2.5, 4),
            lay(BUSH, 3.5, 4),
        ],
        description: "Le troll au fond, deux taureaux de chaque côté, des chasseurs aux ailes.",
        populate: stage => {
            put(stage, TROLL, 3, 0)
            put(stage, BULL, 2, 1)
            put(stage, BULL, 4, 1)
            put(stage, HUNTER, 0, 1)
            put(stage, HUNTER, 6, 1)
            put(stage, ELF_ARCHER, 1, 0)
            put(stage, ELF_ARCHER, 5, 0)
        },
    }),
]
