import { Color } from "../../../../engine/math"
import type { MeshBuilder } from "../../../../engine/gpu"
import { houseParts, wallParts } from "../../sim/town/buildings"
import type { BuildingDetail } from "../../sim/town/buildings"
import type { House } from "../../sim/town/Town"
import { WALL_HEIGHT } from "../../sim/town/Town"
import { addParts } from "./parts"
import { Template, TemplateCache } from "./Template"

/** How many looks of walls, roof and chimney the houses are built in: their variants are rounded to them. */
const HOUSE_LOOKS = 8

/** How many colors of clothes the people wear. */
export const VILLAGER_LOOKS = 4

/** The length of the piece of rampart its impostor shows. */
export const WALL_IMPOSTOR_LENGTH = 12

const HOUSES = new TemplateCache<string>(key => {
    const [width, depth, floors, look, detail] = key.split(":")
    const parts = houseParts(
        Number(width), Number(depth), Number(floors), Number(look) / HOUSE_LOOKS, detail as BuildingDetail,
    )
    return new Template(builder => addParts(builder, parts))
})

/** The shape of a house, in its own space, built once for its size, its look and its detail. */
export function houseTemplate(house: Pick<House, "width" | "depth" | "floors" | "variant">, detail: BuildingDetail): Template {
    const look = Math.min(HOUSE_LOOKS - 1, Math.floor(house.variant * HOUSE_LOOKS))
    return HOUSES.get(`${house.width}:${house.depth}:${house.floors}:${look}:${detail}`)
}

/** The shape a piece of rampart is seen as from afar: its outside, without its tower, centered. */
export function wallImpostorTemplate(): Template {
    return WALL_IMPOSTOR
}

const WALL_IMPOSTOR = new Template(builder => {
    builder.transform.identity().translate(-WALL_IMPOSTOR_LENGTH / 2, 0, 0)
    const parts = wallParts(WALL_IMPOSTOR_LENGTH, WALL_HEIGHT, false, "outside")
    addParts(builder, parts.filter(part => part.shape !== "cylinder"))
    builder.transform.identity()
})

const CLOTHES = [
    new Color(0.55, 0.22, 0.18), new Color(0.25, 0.35, 0.55),
    new Color(0.45, 0.42, 0.25), new Color(0.3, 0.45, 0.3),
]
const SKIN = new Color(0.85, 0.65, 0.5)
const LEGS = new Color(0.25, 0.2, 0.16)

const VILLAGERS = new TemplateCache<number>(look => new Template(builder => addVillager(builder, look)))

/** The shape of a person of a look, standing at the origin, facing -y. */
export function villagerTemplate(variant: number): Template {
    return VILLAGERS.get(Math.min(VILLAGER_LOOKS - 1, Math.floor(variant * VILLAGER_LOOKS)))
}

/** A person: legs, a tunic, arms and a head, a few boxes. */
function addVillager(builder: MeshBuilder, look: number): void {
    const clothes = CLOTHES[look]!
    builder.box(-0.17, -0.1, 0, -0.03, 0.1, 0.85, LEGS)
    builder.box(0.03, -0.1, 0, 0.17, 0.1, 0.85, LEGS)
    builder.box(-0.24, -0.14, 0.8, 0.24, 0.14, 1.45, clothes)
    builder.box(-0.33, -0.08, 0.85, -0.24, 0.08, 1.4, clothes)
    builder.box(0.24, -0.08, 0.85, 0.33, 0.08, 1.4, clothes)
    builder.box(-0.12, -0.12, 1.47, 0.12, 0.12, 1.73, SKIN)
}
