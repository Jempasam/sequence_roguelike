import type { Battle } from "../battle/Battle"
import type { DamageType } from "../battle/DamageType"
import type { Unit } from "../battle/Unit"

/** Something done to the holder of a subject once it has played, to see what it answers. */
export interface Stimulus {
    /** What tells it from the others. */
    readonly name: string

    /** The kind of damage it deals to the holder, none when it deals none. */
    readonly nature: DamageType|null

    /**
     * Put who causes it where it does it from, nothing told: what it moves is not part of what is done.
     *
     * @param other - Who causes it, or whom the holder does it to.
     */
    place(holder: Unit, other: Unit): void

    /** Do it once, the other one placed. */
    trigger(battle: Battle, holder: Unit, other: Unit): void
}

/** Put a unit in front of another, or behind it when `ahead` is below 0, facing it, nothing told. */
export function placeBeside(other: Unit, holder: Unit, ahead: number): void {
    other.position = holder.position.plus(holder.direction.times(ahead))
    other.direction = holder.position.minus(other.position).normalized ?? other.direction
}
