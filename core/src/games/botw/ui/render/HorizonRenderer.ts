import { hashCell } from "../../../../engine/math"
import { MeshBuilder } from "../../../../engine/gpu"
import type { Gpu, Material, Model, Painter } from "../../../../engine/gpu"
import { BIOMES } from "../../sim/world/ChunkTerrain"
import { SEA_LEVEL } from "../../sim/world/WorldGenerator"
import type { WorldGenerator } from "../../sim/world/WorldGenerator"
import { Crossfade } from "./Crossfade"
import { groundLayersInto } from "./terrainColor"
import { addCoverGrid } from "./groundCover"
import { addGroundPoint, emptyLayers, WATER_SURFACE } from "./TerrainMesh"

/** The size of a cell of each ring, in metres: each ring twice as coarse as the one inside it. */
export const HORIZON_STEPS: readonly number[] = [16, 32, 64, 128, 256, 512]

/** How many cells a ring has on a side, hole included. */
export const HORIZON_CELLS = 96

/** How many rows of samples an update takes, so building a ring never stalls a frame. */
const ROWS_PER_UPDATE = 6

/** How far down the ground of the horizon is drawn, so the fine ground hides it near. */
const SINK = 1.5

/** How far a skirt hangs under the inner edge of a ring, as a factor of its step. */
const SKIRT = 0.5

/** The samples of a ring: a margin of one all around, for the normals. */
const SPAN = HORIZON_CELLS + 3

/**
 * What the rings lay over the land: a ground cover, such as the roof of the forests. A cell of a ring is
 * covered as dense as the mean of the land at its corners and its middle: several forests apart in a coarse
 * cell make one sparse roof.
 */
export interface HorizonCover {
    readonly material: Material

    /** How high the cover stands over the ground, in metres. */
    readonly lift: number

    /** The least density a cell is covered from. */
    readonly minDensity: number

    /**
     * How dense the cover is around a point of the land, from 0 to 1.
     *
     * @param step - The side of the cells of the ring, which the cover may read coarser.
     */
    densityAt(x: number, y: number, step: number): number

    /**
     * Is a cell left to others, such as the objects placed one by one near the center of the ring?
     *
     * @param middleX - The middle of the cell, in metres.
     * @param centerX - The center of the ring, near the player when it was built.
     */
    leftAt(middleX: number, middleY: number, centerX: number, centerY: number): boolean

    /**
     * Do the others draw what the cover of a ring centered there leaves them? A ring rebuilt elsewhere waits
     * for it before it takes the place of the old one, so nothing is drawn by no one meanwhile.
     */
    ready?(centerX: number, centerY: number): boolean
}

/** A ring of the horizon, as built. */
interface Ring {
    /** The center it was built around, a multiple of twice its step. */
    centerX: number
    centerY: number

    /** The center of the ring inside when this one was built, which its hole fits. */
    innerX: number
    innerY: number
    models: Model[]
    triangles: number
}

/** A ring being sampled, a few rows an update. */
interface Job {
    readonly level: number
    readonly centerX: number
    readonly centerY: number
    readonly innerX: number
    readonly innerY: number
    readonly hasInner: boolean

    /** The height of the ground, the one drawn (the water flat), and the biome, of each sample. */
    readonly ground: Float32Array
    readonly drawn: Float32Array
    readonly biomes: Uint8Array

    /** The height of the ground at the middle of each cell, for the covers. */
    readonly middleGround: Float32Array

    /** The next row to sample. */
    row: number
}

/**
 * Draws the far land, out to the horizon, as rings of coarse ground around the player, each twice as coarse
 * as the one inside it: a clipmap.
 *
 * @remarks
 * The rings are sampled from the generator directly, without chunks. Each is a grid of
 * {@link HORIZON_CELLS} cells on a side, centered on a multiple of twice its step, with a hole where the ring
 * inside lies, so the rings meet edge to edge. A skirt hangs under the inner edge of each ring to close the
 * cracks. A ring is built again once the player has left its center by a step: its samples are taken a few
 * rows an update, while the old ring is still drawn, and it replaces it once complete and the ring outside
 * has its hole where it now is, both at once, so no strip is ever left bare. The water is drawn
 * flat at the sea level.
 *
 * The first ring covers the chunks drawn in detail. It is drawn in its own pass, before them and with a depth
 * range of its own, a little sunk, so the fine ground always lies over it.
 */
export class HorizonRenderer {

    constructor(gpu: Gpu, material: Material, generator: WorldGenerator, cover?: HorizonCover){
        this.#gpu = gpu
        this.#material = material
        this.#generator = generator
        this.#cover = cover ?? null
    }


    /** How far the farthest ring reaches from the player, in metres. */
    public static get reach(): number {
        return HORIZON_STEPS[HORIZON_STEPS.length - 1] * HORIZON_CELLS / 2
    }

    /** The triangles drawn. */
    public get triangles(): number {
        let sum = 0
        for(const ring of this.#rings) if(ring) sum += ring.triangles
        return sum
    }

    /** How many rings are built. */
    public get ringCount(): number {
        return this.#rings.filter(ring => ring !== null).length
    }

    /** Is a ring being built? */
    public get busy(): boolean { return this.#job !== null }

    /**
     * Follow the player: go on with the ring being built, or start the next one it moved away from.
     *
     * @param rows - How many rows of samples to take at most.
     */
    public update(x: number, y: number, rows = ROWS_PER_UPDATE): void {
        for(let level = HORIZON_STEPS.length - 1; level >= 0; level--){
            if(this.#staged[level]) this.#commit(level)
        }
        let left = rows
        while(left > 0){
            if(!this.#job) this.#job = this.#nextJob(x, y)
            const job = this.#job
            if(!job) return
            left -= this.#sample(job, left)
            if(job.row < SPAN) return
            this.#finish(job)
            this.#job = null
        }
    }

    /** Build every ring around a point at once: for the start, when nothing is drawn yet. */
    public complete(x: number, y: number): void {
        this.#patient = false
        for(let guard = 0; guard < 4 * HORIZON_STEPS.length; guard++){
            this.update(x, y, SPAN)
            if(!this.#job && !this.#nextJob(x, y)) break
        }
        this.#patient = true
    }

    /** The centers of the rings drawn, staged or being built: the cover leaves cells to others near them. */
    public get centers(): readonly { x: number, y: number }[] {
        const centers: { x: number, y: number }[] = []
        for(const ring of [...this.#rings, ...this.#staged, this.#job]){
            if(ring) centers.push({ x: ring.centerX, y: ring.centerY })
        }
        return centers
    }

    /**
     * Does a drawn ring lay its cover over a point, if the land there is dense enough? Not where a ring is
     * hollow for the one inside, nor where the cover leaves the cell to others.
     */
    public coverAt(x: number, y: number): boolean {
        const cover = this.#cover
        if(!cover) return false
        for(let level = 0; level < HORIZON_STEPS.length; level++){
            const ring = this.#rings[level]
            if(!ring) continue
            const step = HORIZON_STEPS[level]
            const half = HORIZON_CELLS / 2 * step
            if(Math.abs(x - ring.centerX) >= half || Math.abs(y - ring.centerY) >= half) continue
            const middleX = (Math.floor((x - ring.centerX + half) / step) + 0.5) * step + ring.centerX - half
            const middleY = (Math.floor((y - ring.centerY + half) / step) + 0.5) * step + ring.centerY - half
            if(level > 0){
                const inner = HORIZON_CELLS / 2 * HORIZON_STEPS[level - 1]
                const hollow = Math.abs(middleX - ring.innerX) < inner
                    && Math.abs(middleY - ring.innerY) < inner
                if(hollow) return false
            }
            return !cover.leftAt(middleX, middleY, ring.centerX, ring.centerY)
        }
        return false
    }

    /** Draw the rings. */
    public draw(painter: Painter, now = 0): void {
        for(const fade of this.#fades) fade.draw(painter, now)
    }

    /** Free the geometry. */
    public dispose(): void {
        for(const fade of this.#fades) fade.dispose()
        for(const ring of this.#staged) if(ring) for(const model of ring.models) model.dispose()
        this.#rings.fill(null)
        this.#staged.fill(null)
        this.#job = null
    }


    readonly #gpu: Gpu
    readonly #material: Material
    readonly #generator: WorldGenerator
    readonly #cover: HorizonCover | null
    readonly #builder = new MeshBuilder()
    readonly #rings: (Ring | null)[] = HORIZON_STEPS.map(() => null)

    /** The rings built but not drawn yet, waiting for the ring outside them to follow. */
    readonly #staged: (Ring | null)[] = HORIZON_STEPS.map(() => null)

    /** The models of each ring drawn, which fade in over the old ones when a ring is put in place. */
    readonly #fades = HORIZON_STEPS.map(() => new Crossfade())
    readonly #layers = emptyLayers()
    #job: Job | null = null

    /** Does a ring wait for the others to be ready before it is drawn? Not while all are built at once. */
    #patient = true

    /** The first ring out of place around a point, from the inside: a ring's hole follows the one inside. */
    #nextJob(x: number, y: number): Job | null {
        for(let level = 0; level < HORIZON_STEPS.length; level++){
            const snap = 2 * HORIZON_STEPS[level]
            const centerX = Math.round(x / snap) * snap
            const centerY = Math.round(y / snap) * snap
            const ring = this.#effective(level)
            const inner = level > 0 ? this.#effective(level - 1) : null
            if(level > 0 && !inner) return null
            const innerX = inner?.centerX ?? 0
            const innerY = inner?.centerY ?? 0
            const placed = ring && ring.centerX === centerX && ring.centerY === centerY
                && ring.innerX === innerX && ring.innerY === innerY
            if(placed) continue
            const count = SPAN * SPAN
            return {
                level, centerX, centerY, innerX, innerY, hasInner: inner !== null,
                ground: new Float32Array(count), drawn: new Float32Array(count),
                biomes: new Uint8Array(count), row: 0,
                middleGround: new Float32Array(HORIZON_CELLS * HORIZON_CELLS),
            }
        }
        return null
    }

    /** Take some rows of samples of a ring. @returns How many were taken. */
    #sample(job: Job, rows: number): number {
        const step = HORIZON_STEPS[job.level]
        const left = job.centerX - HORIZON_CELLS / 2 * step
        const top = job.centerY - HORIZON_CELLS / 2 * step
        const generator = this.#generator
        let taken = 0
        while(taken < rows && job.row < SPAN){
            const j = job.row
            for(let i = 0; i < SPAN; i++){
                const x = left + (i - 1) * step
                const y = top + (j - 1) * step
                const h = generator.height(x, y)
                const at = j * SPAN + i
                job.ground[at] = h
                job.drawn[at] = Math.max(h, SEA_LEVEL)
                job.biomes[at] = BIOMES.indexOf(generator.biome(x, y, h))
            }
            const cellRow = j - 1
            if(this.#cover && cellRow >= 0 && cellRow < HORIZON_CELLS){
                const y = top + (cellRow + 0.5) * step
                for(let i = 0; i < HORIZON_CELLS; i++){
                    const x = left + (i + 0.5) * step
                    const h = generator.height(x, y)
                    job.middleGround[cellRow * HORIZON_CELLS + i] = h
                }
            }
            job.row++
            taken++
        }
        return taken
    }

    /** Make the models of a ring all sampled, and put it in place of the old one. */
    #finish(job: Job): void {
        const { level, centerX, centerY, drawn, biomes } = job
        const step = HORIZON_STEPS[level]
        const cells = HORIZON_CELLS
        const size = cells + 1
        const left = centerX - cells / 2 * step
        const top = centerY - cells / 2 * step

        /** Is a cell in the hole the ring inside fills? */
        const hollow = (i: number, j: number): boolean => {
            if(!job.hasInner || i < 0 || j < 0 || i >= cells || j >= cells) return false
            const half = HORIZON_CELLS / 2 * HORIZON_STEPS[level - 1]
            const x = left + (i + 0.5) * step
            const y = top + (j + 0.5) * step
            return Math.abs(x - job.innerX) < half && Math.abs(y - job.innerY) < half
        }

        // VERTICES //
        const builder = this.#builder.clear()
        builder.transform.identity()
        const base = builder.begin(size * size)
        const layers = this.#layers
        const vertex = (i: number, j: number, drop: number): void => {
            const at = (j + 1) * SPAN + (i + 1)
            const dx = (drawn[at + 1] - drawn[at - 1]) / (2 * step)
            const dy = (drawn[at + SPAN] - drawn[at - SPAN]) / (2 * step)
            const length = Math.hypot(dx, dy, 1)
            const x = left + i * step
            const y = top + j * step
            const z = drawn[at] - SINK - drop
            if(job.ground[at] < SEA_LEVEL){
                // The sea, flat and drawn as water.
                builder.surface = WATER_SURFACE
                builder.point(x, y, z, 0, 0, 1, 0, 0, 0.08, 0.24, 0.44, 1)
                builder.surface = 0
                return
            }
            groundLayersInto(BIOMES[biomes[at]], Math.hypot(dx, dy), hashCell(1, x, y, 3), layers)
            addGroundPoint(builder, x, y, z, -dx / length, -dy / length, 1 / length, layers)
        }
        for(let j = 0; j < size; j++) for(let i = 0; i < size; i++) vertex(i, j, 0)

        // CELLS, AND SKIRTS ALONG THE HOLE //
        const skirts: [number, number, number, number][] = []
        for(let j = 0; j < cells; j++){
            for(let i = 0; i < cells; i++){
                if(hollow(i, j)) continue
                const a = base + j * size + i
                builder.triangle(a, a + 1, a + size + 1)
                builder.triangle(a, a + size + 1, a + size)
                if(hollow(i, j - 1)) skirts.push([i, j, i + 1, j])
                if(hollow(i, j + 1)) skirts.push([i, j + 1, i + 1, j + 1])
                if(hollow(i - 1, j)) skirts.push([i, j, i, j + 1])
                if(hollow(i + 1, j)) skirts.push([i + 1, j, i + 1, j + 1])
            }
        }
        if(skirts.length > 0){
            const start = builder.begin(skirts.length * 2)
            skirts.forEach(([i0, j0, i1, j1], k) => {
                vertex(i0, j0, step * SKIRT)
                vertex(i1, j1, step * SKIRT)
                const top0 = base + j0 * size + i0
                const top1 = base + j1 * size + i1
                const low0 = start + 2 * k
                builder.triangle(top0, top1, low0 + 1)
                builder.triangle(top0, low0 + 1, low0)
            })
        }

        const old = this.#staged[level]
        const models = builder.build(this.#gpu, this.#material)
        let triangles = builder.triangleCount

        // THE COVERS OVER THE LAND, OUT OF THE HOLE //
        const cover = this.#cover
        if(cover){
            const lift = new Float32Array(cells * cells)
            const density = new Float32Array(cells * cells)
            /** How dense the land is at a sample of the ring, 0 under the sea. */
            const sampleDensity = (at: number): number => {
                if(job.ground[at] < SEA_LEVEL) return 0
                const i = at % SPAN
                const j = Math.floor(at / SPAN)
                return cover.densityAt(left + (i - 1) * step, top + (j - 1) * step, step)
            }
            for(let j = 0; j < cells; j++){
                for(let i = 0; i < cells; i++){
                    const at = (j + 1) * SPAN + (i + 1)
                    const middleX = left + (i + 0.5) * step
                    const middleY = top + (j + 0.5) * step
                    if(hollow(i, j) || cover.leftAt(middleX, middleY, centerX, centerY)) continue
                    const ground = job.middleGround[j * cells + i]
                    const middle = ground < SEA_LEVEL ? 0 : cover.densityAt(middleX, middleY, step)
                    const corners = sampleDensity(at) + sampleDensity(at + 1) + sampleDensity(at + SPAN)
                        + sampleDensity(at + SPAN + 1)
                    const mean = (corners + middle) / 5
                    if(mean < cover.minDensity) continue
                    lift[j * cells + i] = cover.lift
                    density[j * cells + i] = mean
                }
            }
            builder.clear()
            const groundAt = (i: number, j: number): number => drawn[(j + 1) * SPAN + (i + 1)] - SINK
            addCoverGrid(builder, lift, density, cells, step, left, top, groundAt)
            models.push(...builder.build(this.#gpu, cover.material))
            triangles += builder.triangleCount
        }

        this.#staged[level] = {
            centerX, centerY, innerX: job.innerX, innerY: job.innerY, models, triangles,
        }
        if(old) for(const model of old.models) model.dispose()
        this.#commit(level)
    }

    /**
     * Put the staged rings up to a level in place of the drawn ones, once the ring outside them has its hole
     * where they now are: else the strip the inner ring left and its outer ring still holes would show the
     * sky until the outer one is built again.
     */
    #commit(level: number): void {
        const ring = this.#staged[level]!
        const outer = this.#effective(level + 1)
        const fits = !outer || outer.innerX === ring.centerX && outer.innerY === ring.centerY
        if(!fits) return
        const ready = this.#cover?.ready
        if(this.#patient && ready){
            for(let k = 0; k <= level; k++){
                const staged = this.#staged[k]
                if(staged && !ready(staged.centerX, staged.centerY)) return
            }
        }
        for(let k = 0; k <= level; k++){
            const staged = this.#staged[k]
            if(!staged) continue
            this.#fades[k]!.replace(staged.models, this.#patient)
            this.#rings[k] = staged
            this.#staged[k] = null
        }
    }

    /** The ring of a level as it will be: the staged one if any, else the drawn one. */
    #effective(level: number): Ring | null {
        return this.#staged[level] ?? this.#rings[level] ?? null
    }
}
