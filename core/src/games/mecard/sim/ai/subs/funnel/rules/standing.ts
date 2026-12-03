import type { Side } from "../../../../consequence/CardSheet"

import type { World } from "../World"

/** The places, among the units of the battle, of the living units of a side blows touch, ours left out. */
export function standing(world: World, side: Side): number[] {
    const { unit, view } = world.scene
    const found: number[] = []
    view.units.forEach((other, index) => {
        if(other === unit || !other.alive || !other.touchable || world.sideOf(other) !== side) return
        found.push(index)
    })
    return found
}
