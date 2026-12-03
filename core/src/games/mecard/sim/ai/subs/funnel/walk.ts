import type { Blocks, Block } from "./blocks"
import type { Candidate } from "./candidates"
import type { Signals, Weights } from "./FunnelParameters"
import type { Rule } from "./Rule"
import { Tally, weightsInOrder } from "./Tally"
import type { World } from "./World"

/** What the rules know partway through a chain, and what follows it, by the next block. */
interface Node {
    readonly memories: readonly unknown[]
    readonly tally: Tally
    readonly world: World|null
    readonly children: Map<Block, Node>
}

/**
 * Reads candidates with some rules, their usables first, then their blocks. What was read of a start another
 * block follows is kept in a tree, so the candidates starting alike read it once. The last block of a
 * candidate is read without being kept: most candidates are never the start of another.
 */
export class Walk {

    /** @param world - Makes the world as the round starts, for rules that see the geometry. */
    constructor(
        private readonly rules: readonly Rule[],
        weights: Weights,
        private readonly blocks: Blocks,
        private readonly world: (() => World)|null = null,
    ){
        this.#weights = weightsInOrder(weights)
    }


    /** What the weights make of what the rules see of a candidate. */
    public score(candidate: Candidate): number {
        return this.#read(candidate).score(this.#weights)
    }

    /** What the rules see of a candidate. */
    public signals(candidate: Candidate): Signals {
        return this.#read(candidate).signals()
    }


    readonly #weights: Float64Array

    /** Where a candidate is read to its end, the same one for all of them. */
    readonly #ended = new Tally()

    /** What the rules remember once the last block of a candidate is read, good until the next one is. */
    readonly #last: unknown[] = []

    #root: Node|null = null

    /** What the rules see of a candidate, in a tally good until the next one is read. */
    #read(candidate: Candidate): Tally {
        // THE BLOCKS ANOTHER ONE FOLLOWS //
        let node = this.#start()
        let last: Block|null = null
        for(const at of candidate.usables){
            if(last) node = this.#child(node, last)
            last = this.blocks.usable(at)
        }
        for(const block of this.blocks.of(candidate.cards)){
            if(last) node = this.#child(node, last)
            last = block
        }
        // THE LAST ONE, FOUND IN THE TREE OR READ WITHOUT BEING KEPT THERE //
        const kept = last ? node.children.get(last) : node
        const tally = this.#ended.copy((kept ?? node).tally)
        let memories = (kept ?? node).memories
        let world = (kept ?? node).world
        if(last && !kept){
            world = node.world?.after(last) ?? null
            memories = this.#readBlock(node, last, world, tally, this.#last)
        }
        // THE END //
        for(let at = 0; at < this.rules.length; at++){
            this.rules[at].end(memories[at], world, candidate, tally)
        }
        return tally
    }

    #start(): Node {
        this.#root ??= {
            memories: this.rules.map(rule => rule.start()),
            tally: new Tally(),
            world: this.world?.() ?? null,
            children: new Map(),
        }
        return this.#root
    }

    /** The node once a block was read after another node. */
    #child(node: Node, block: Block): Node {
        let child = node.children.get(block)
        if(!child){
            const tally = new Tally().copy(node.tally)
            const world = node.world?.after(block) ?? null
            const memories = this.#readBlock(node, block, world, tally, [])
            child = { memories, tally, world, children: new Map() }
            node.children.set(block, child)
        }
        return child
    }

    /**
     * Read a block after a node, adding to a tally what the rules see of it.
     *
     * @param after - The world once the block played.
     * @param memories - Where what each rule remembers from here on is written.
     */
    #readBlock(node: Node, block: Block, after: World|null, tally: Tally, memories: unknown[]): unknown[] {
        for(let at = 0; at < this.rules.length; at++){
            memories[at] = this.rules[at].read(node.memories[at], block, node.world, after, tally)
        }
        return memories
    }
}
