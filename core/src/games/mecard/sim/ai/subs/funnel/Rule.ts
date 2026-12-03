import type { Block } from "./blocks"
import type { Candidate } from "./candidates"
import type { Tally } from "./Tally"
import type { World } from "./World"

/**
 * One heuristic. It reads a chain block by block, from left to right, keeping in its memory what it needs of
 * the blocks before: chains starting alike share it. It adds named signals to a tally, never a score.
 *
 * @remarks
 * A memory is never changed: a block gives another, since the one given serves other chains too.
 */
export interface Rule<M = unknown> {
    /** What it remembers before the first block. */
    start(): M

    /**
     * Add to the tally what it sees of a block.
     *
     * @param world - The battle imagined as the block plays, none for the heuristics that see no geometry.
     * @param after - The battle imagined once it played, none as the world.
     * @returns What it remembers from here on.
     */
    read(memory: M, block: Block, world: World|null, after: World|null, tally: Tally): M

    /** Add to the tally what it sees once the whole chain is read. */
    end(memory: M, world: World|null, candidate: Candidate, tally: Tally): void
}
