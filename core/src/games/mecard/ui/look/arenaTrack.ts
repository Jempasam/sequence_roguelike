import { modulo } from "./arenaWalk"
import type { Trace } from "./arenaWalk"

/** A loop of the arena as flat numbers, read without building a point each time. */
export class Track {


    /** How long the loop is in the arena. */
    public readonly length: number

    /** The x of the point last read. */
    public x = 0

    /** Its y. */
    public y = 0

    constructor(trace: Trace){
        this.#count = trace.world.length
        this.#x = Float64Array.from(trace.world, point => point.x)
        this.#y = Float64Array.from(trace.world, point => point.y)
        this.#starts = Float64Array.from(trace.starts)
        this.length = trace.length
    }


    /** Read the point a length along the loop, wherever it starts over. */
    public at(along: number): void {
        const turned = modulo(along, this.length)
        const low = this.#sideOf(turned)
        const next = low + 1 === this.#count ? 0 : low + 1
        const end = next === 0 ? this.length : this.#starts[next]
        const span = end - this.#starts[low]
        const share = span === 0 ? 0 : (turned - this.#starts[low]) / span
        this.x = this.#x[low] + (this.#x[next] - this.#x[low]) * share
        this.y = this.#y[low] + (this.#y[next] - this.#y[low]) * share
    }

    /** The length between two others whose point is the closest to a point. */
    public closest(x: number, y: number, from: number, to: number): number {
        let turn = Math.floor(from / this.length)
        let index = this.#sideOf(modulo(from, this.length))
        let best = from
        let gap = Infinity
        let start = from
        this.at(from)
        let startX = this.x
        let startY = this.y
        for(;;){
            // THE NEXT CORNER OF THE LOOP, OR THE END //
            let along = turn * this.length + this.#starts[index]
            while(along <= start + 1e-6 && along < to - 1e-6){
                index++
                if(index === this.#count){
                    index = 0
                    turn++
                }
                along = turn * this.length + this.#starts[index]
            }
            const last = along >= to - 1e-6
            const stop = last ? to : along
            if(last) this.at(to)
            const endX = last ? this.x : this.#x[index]
            const endY = last ? this.y : this.#y[index]
            // THE CLOSEST POINT OF THE STRAIGHT SIDE UP TO IT //
            const sideX = endX - startX
            const sideY = endY - startY
            const square = sideX * sideX + sideY * sideY
            const reached = (x - startX) * sideX + (y - startY) * sideY
            const share = square === 0 ? 0 : Math.min(1, Math.max(0, reached / square))
            const dx = startX + sideX * share - x
            const dy = startY + sideY * share - y
            const away = dx * dx + dy * dy
            if(away < gap){
                gap = away
                best = start + (stop - start) * share
            }
            if(last) return best
            start = stop
            startX = endX
            startY = endY
        }
    }


    readonly #x: Float64Array
    readonly #y: Float64Array
    readonly #starts: Float64Array
    readonly #count: number

    /** The side holding a length from the start of the loop, within one turn. */
    #sideOf(turned: number): number {
        let low = 0
        let high = this.#count - 1
        while(low < high){
            const middle = (low + high + 1) >> 1
            if(this.#starts[middle] <= turned) low = middle
            else high = middle - 1
        }
        return low
    }
}
