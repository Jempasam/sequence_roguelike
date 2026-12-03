import type { Block } from "../blocks"
import type { Rule } from "../Rule"
import type { Tally } from "../Tally"
import type { World } from "../World"

/** The hearts the blocks before took from each unit, by its place among the units of the battle. */
type Dealt = ReadonlyMap<number, number>

/**
 * The life the block takes from the units standing where it reaches, foes and allies, never more than a unit
 * has left over the whole chain; who it kills; the part of the life each foe had left that it takes; and a
 * blow that takes nothing from any foe.
 */
export class Hit implements Rule<Dealt> {

    public start(): Dealt {
        return new Map()
    }

    public read(before: Dealt, block: Block, world: World|null, _: unknown, tally: Tally): Dealt {
        if(!world) return before
        const { view, unit: ours } = world.scene
        let dealt = before
        let foeDamage = 0
        let minionDamage = 0
        let allyDamage = 0
        let foeKill = 0
        let allyKill = 0
        let blown = 0
        let foeShare = 0
        /** What a blow takes from a unit with the blows before, which it adds to them: and does it kill? */
        const strike = (index: number, damage: number, life: number): [taken: number, killed: boolean] => {
            const done = dealt.get(index) ?? 0
            const taken = Math.min(damage, life - done)
            if(taken <= 0) return [0, false]
            if(dealt === before) dealt = new Map(before)
            ;(dealt as Map<number, number>).set(index, done + taken)
            return [taken, done + taken >= life]
        }
        // OURSELVES //
        if(block.sheet.self.damage > 0){
            const [taken, killed] = strike(view.units.indexOf(ours), block.sheet.self.damage, ours.life)
            allyDamage += taken
            if(killed) allyKill++
        }
        // THOSE IT REACHES //
        for(const { unit, side, effect } of world.reached(block)){
            if(effect.damage <= 0) continue
            const [taken, killed] = strike(view.units.indexOf(unit), effect.damage, unit.life)
            if(side === "ally"){
                allyDamage += taken
                if(killed && unit.decisive) allyKill++
                continue
            }
            blown += taken
            if(!unit.decisive) minionDamage += taken
            else {
                foeDamage += taken
                if(taken > 0) foeShare += taken / unit.life
                if(killed) foeKill++
            }
        }
        tally.add("foeDamage", foeDamage)
        tally.add("allyDamage", allyDamage)
        tally.add("minionDamage", minionDamage)
        tally.add("earlyDamage", foeDamage / (world.pass + 1))
        tally.add("foeKill", foeKill)
        tally.add("foeShare", foeShare)
        tally.add("allyKill", allyKill)
        const offensive = block.sheet.foe.some(effect => effect.damage > 0)
        tally.add("wastedBlow", offensive && blown === 0 ? 1 : 0)
        return dealt
    }

    public end(): void {}
}
