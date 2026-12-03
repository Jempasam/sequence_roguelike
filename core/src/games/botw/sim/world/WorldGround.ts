import type { SpawnGround } from "../objects/ObjectSpawner"
import type { Biome } from "./ChunkTerrain"
import { chunkOf } from "./ChunkTerrain"
import { LazyChunkGround } from "./LazyChunkGround"
import type { WorldGenerator } from "./WorldGenerator"

/**
 * The ground anywhere, as the chunks have it: what places the objects that stand outside the chunk they
 * belong to, such as the trees of a forest that spills over its neighbours.
 *
 * @remarks
 * A point is read from the ground of its chunk: the one given when it is that chunk, else a chunk read from
 * the generator only where asked, which gives exactly what the built chunk gives.
 */
export class WorldGround {

    constructor(private readonly generator: WorldGenerator, own?: SpawnGround){
        if(own) this.#grounds.set(`${own.cx}:${own.cy}`, own)
    }


    /** The height of the ground at a point. */
    public heightAt(x: number, y: number): number {
        return this.#at(x, y).heightAt(x, y)
    }

    /** The biome of the sample of its chunk nearest a point. */
    public biomeAt(x: number, y: number): Biome {
        const ground = this.#at(x, y)
        return ground.biomeOf(Math.round(x - ground.originX), Math.round(y - ground.originY))
    }


    #at(x: number, y: number): SpawnGround {
        const { cx, cy } = chunkOf(x, y)
        const key = `${cx}:${cy}`
        let ground = this.#grounds.get(key)
        if(!ground){
            ground = new LazyChunkGround(this.generator, cx, cy)
            this.#grounds.set(key, ground)
        }
        return ground
    }


    readonly #grounds = new Map<string, SpawnGround>()
}
