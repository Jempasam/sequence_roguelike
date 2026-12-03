import type { Rng } from "../../../base/Rng"

/** How a candidate is judged: a score, or several compared one after the other, the higher the better. */
export type Rank = number|readonly number[]

/** At most how many of the candidates of a group are kept, while others are left. */
export interface GroupLimit<T> {
    group(candidate: T): string
    readonly perGroup: number
}

/** The candidates that hold with the others, those left out taken away until all that are left hold. */
export function keep<T>(
    candidates: readonly T[], isValid: (candidate: T, left: readonly T[]) => boolean,
): T[] {
    let left = [...candidates]
    for(;;){
        const kept = left.filter(each => isValid(each, left))
        if(kept.length === left.length) return kept
        left = kept
    }
}

/** Does a rank come before another: negative when the first is better. */
export function compare(first: Rank, second: Rank): number {
    // TWO NUMBERS, THE COMMON CASE, ARE COMPARED WITHOUT MAKING AN ARRAY OF EACH //
    if(typeof first === "number" && typeof second === "number"){
        if(first === second) return 0
        return first > second ? -1 : 1
    }
    const one = typeof first === "number" ? [first] : first
    const other = typeof second === "number" ? [second] : second
    for(let index = 0; index < Math.max(one.length, other.length); index++){
        const a = one[index] ?? 0
        const b = other[index] ?? 0
        if(a !== b) return a > b ? -1 : 1
    }
    return 0
}

/**
 * The first items of a stable sort, as many as a number of them, found without sorting the others: an item no
 * better than the last one kept is passed over at once, another takes its place among those kept, after those
 * as good.
 */
function firsts<T>(items: readonly T[], count: number, order: (first: T, second: T) => number): T[] {
    const kept: T[] = []
    for(const item of items){
        const worst: T|undefined = kept[count - 1]
        if(worst !== undefined && order(item, worst) >= 0) continue
        let low = 0
        let high = kept.length
        while(low < high){
            const middle = low + high >> 1
            if(order(kept[middle], item) <= 0) low = middle + 1
            else high = middle
        }
        kept.splice(low, 0, item)
        if(kept.length > count) kept.pop()
    }
    return kept
}

/**
 * The best candidates a judge finds, the best first. With no more candidates than places, they are all kept
 * as they come, the judge never asked.
 *
 * @param rng - What breaks the ties: many candidates are judged alike, and the order they come in must not
 * choose among them.
 * @param limit - With it, a candidate whose group holds its share already is passed over; the places left at
 * the end go to the best of those passed over.
 */
export function best<T>(
    candidates: readonly T[], judge: (candidate: T) => Rank, count: number, rng: Rng, limit?: GroupLimit<T>,
): T[] {
    if(candidates.length <= count) return [...candidates]
    const drawn = [...candidates]
    rng.shuffle(drawn)
    // THE SORTS ARE STABLE: TIES STAY IN THE ORDER DRAWN //
    const ranked = drawn.map(candidate => ({ candidate, rank: judge(candidate) }))
    const order = (first: { rank: Rank }, second: { rank: Rank }) => compare(first.rank, second.rank)
    if(!limit || limit.perGroup === Infinity){
        return firsts(ranked, count, order).map(each => each.candidate)
    }
    ranked.sort(order)
    const held = new Map<string, number>()
    const kept: T[] = []
    const passed: T[] = []
    for(const { candidate } of ranked){
        if(kept.length >= count) break
        const group = limit.group(candidate)
        const size = held.get(group) ?? 0
        if(size >= limit.perGroup){
            passed.push(candidate)
            continue
        }
        held.set(group, size + 1)
        kept.push(candidate)
    }
    return [...kept, ...passed.slice(0, count - kept.length)]
}

/** Candidates drawn at random down to a number of them, all of them when there are no more than that. */
export function sample<T>(candidates: readonly T[], count: number, rng: Rng): T[] {
    const drawn = [...candidates]
    if(drawn.length <= count) return drawn
    // ONLY THE PLACES KEPT ARE DRAWN, NOT THE WHOLE LIST SHUFFLED //
    for(let at = 0; at < count; at++){
        const picked = at + rng.int(drawn.length - at)
        const swapped = drawn[at]
        drawn[at] = drawn[picked]
        drawn[picked] = swapped
    }
    return drawn.slice(0, count)
}
