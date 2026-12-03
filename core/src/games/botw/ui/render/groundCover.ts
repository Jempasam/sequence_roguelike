import type { MeshBuilder } from "../../../../engine/gpu"

/** What a ground cover is laid on: the height of the ground at a point. */
export interface CoverGround {
    heightAt(x: number, y: number): number
}

/** A round roof: the disk it covers, in metres, how high it stands and how dense it is, from 0 to 1. */
export interface RoundRoof {
    readonly x: number
    readonly y: number
    readonly radius: number
    readonly lift: number
    readonly density: number
}

/**
 * Add the roof of a forest: a ground cover over the cells of a grid whose middle lies in its disk, so it is
 * round, rounding down toward the ground at its edge.
 *
 * @remarks
 * The grid is aligned on multiples of its step across the world, so the roofs of two forests side by side
 * share their vertices where their disks meet.
 *
 * @param step - The side of a cell, in metres: coarser for a roof seen from farther.
 */
export function addRoundRoof(builder: MeshBuilder, ground: CoverGround, roof: RoundRoof, step: number): void {
    const originX = Math.floor((roof.x - roof.radius) / step) * step
    const originY = Math.floor((roof.y - roof.radius) / step) * step
    const cells = Math.ceil(Math.max(roof.x + roof.radius - originX, roof.y + roof.radius - originY) / step)
    const lift = new Float32Array(cells * cells)
    const density = new Float32Array(cells * cells)
    for(let j = 0; j < cells; j++){
        for(let i = 0; i < cells; i++){
            const x = originX + (i + 0.5) * step
            const y = originY + (j + 0.5) * step
            if(Math.hypot(x - roof.x, y - roof.y) > roof.radius) continue
            lift[j * cells + i] = roof.lift
            density[j * cells + i] = roof.density
        }
    }
    const groundAt = (i: number, j: number): number => ground.heightAt(originX + i * step, originY + j * step)
    addCoverGrid(builder, lift, density, cells, step, originX, originY, groundAt)
}

/**
 * Add a ground cover over a grid of cells: each cell lifted by its own height above the ground, none where
 * it is 0. The cover rounds down toward the ground at its edges, as {@link addRoundRoof} tells.
 *
 * @param lift - How high the cover stands over each cell, row after row, 0 where there is none.
 * @param density - How dense the cover is over each cell, from 0 to 1, written in the fourth component of
 * the data of its vertices, the mean of the covered cells around each.
 * @param cells - The cells of the grid on a side.
 * @param step - The side of a cell, in metres.
 * @param groundAt - The height of the ground at a vertex of the grid, from 0 to `cells` along each axis.
 */
export function addCoverGrid(
    builder: MeshBuilder, lift: Float32Array, density: Float32Array, cells: number, step: number,
    originX: number, originY: number, groundAt: (i: number, j: number) => number,
): void {
    // THE HEIGHT AND THE DENSITY OF EACH VERTEX, FROM THE CELLS AROUND IT //
    const side = cells + 1
    const heights = new Float32Array(side * side)
    const densities = new Float32Array(side * side)
    for(let j = 0; j < side; j++){
        for(let i = 0; i < side; i++){
            let sum = 0
            let dense = 0
            let covered = 0
            for(const [di, dj] of AROUND){
                const ci = i + di
                const cj = j + dj
                if(ci < 0 || cj < 0 || ci >= cells || cj >= cells) continue
                const value = lift[cj * cells + ci]
                if(value <= 0) continue
                sum += value
                dense += density[cj * cells + ci]
                covered++
            }
            const share = covered / 4
            const rise = covered > 0 ? sum / covered * (0.35 + 0.65 * share * share) : 0
            heights[j * side + i] = groundAt(i, j) + rise
            densities[j * side + i] = covered > 0 ? dense / covered : 0
        }
    }
    // THE VERTICES, LIT BY THE SLOPE OF THE COVER //
    const index = new Int32Array(side * side).fill(-1)
    let count = 0
    for(let j = 0; j < side; j++){
        for(let i = 0; i < side; i++) if(touchesCover(lift, cells, i, j)) index[j * side + i] = count++
    }
    if(count === 0) return
    const base = builder.begin(count)
    const at = (i: number, j: number): number => {
        return heights[Math.min(side - 1, Math.max(0, j)) * side + Math.min(side - 1, Math.max(0, i))]
    }
    for(let j = 0; j < side; j++){
        for(let i = 0; i < side; i++){
            if(index[j * side + i] < 0) continue
            const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * step)
            const dy = (at(i, j + 1) - at(i, j - 1)) / (2 * step)
            const x = originX + i * step
            const y = originY + j * step
            builder.surface = densities[j * side + i]
            builder.point(x, y, heights[j * side + i], -dx, -dy, 1, x, y, 1, 1, 1, 1)
        }
    }
    builder.surface = 0
    // THE TRIANGLES OF THE COVERED CELLS //
    for(let j = 0; j < cells; j++){
        for(let i = 0; i < cells; i++){
            if(lift[j * cells + i] <= 0) continue
            const a = base + index[j * side + i]
            const b = base + index[j * side + i + 1]
            const c = base + index[(j + 1) * side + i + 1]
            const d = base + index[(j + 1) * side + i]
            builder.triangle(a, b, c)
            builder.triangle(a, c, d)
        }
    }
}

/** The four cells around a vertex, by their offset from it. */
const AROUND = [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const

function touchesCover(lift: Float32Array, cells: number, i: number, j: number): boolean {
    for(const [di, dj] of AROUND){
        const ci = i + di
        const cj = j + dj
        if(ci >= 0 && cj >= 0 && ci < cells && cj < cells && lift[cj * cells + ci] > 0) return true
    }
    return false
}
