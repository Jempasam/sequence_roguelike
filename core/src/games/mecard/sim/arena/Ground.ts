import type { Rng } from "../base/Rng"
import { Vector2 } from "../base/Vector2"
import type { HazardType } from "../hazard/HazardType"
import { UNIT_RADIUS } from "../battle/Unit"

import type { ArenaShape } from "./ArenaShape"

// The ground of an arena as the fight that is fought on it sees it: where its units may stand, from what the
// fight
// wishes of them, and where its hazards may be laid.

/**
 * How far from the party a monster stands: the depth of the half of the arena it starts in, as a share of
 * its height.
 */
const MONSTER_BAND = 0.38

/** The share of the height of the arena, from its bottom, where the party starts. */
const PARTY_BAND = 0.4

/** How far from the middle of the arena, up and down, the hazards a fight lays lie, in meters. */
const HAZARD_HALF_BAND = 1

/**
 * How far from the walls the line of the first monsters is, in meters, and how far apart spots of the grid
 * are.
 */
const MARGIN = 1
const STEP = 0.5

/**
 * How far from each other two bodies keep at least, in meters, and how many of the best spots a draw is made
 * among.
 */
const GAP = 0.25
const CHOICES = 3

/** How far a hazard keeps from the units already on the ground, in meters. */
const HAZARD_GAP = 0.4

/** How deep the ranks of the monsters lie from each other, at most, in meters. */
const MAX_RANK_DEPTH = 2.5

/**
 * How deep a row of the party stands from the one before, and how far apart its characters stand, in meters.
 */
const PARTY_ROW = 1
const PARTY_SPACING = 2
const PARTY_ROW_SIZE = 3

/** How far ahead among the monsters a fight wants one to stand. */
export type Rank = "front"|"middle"|"back"

/** A body of the ground that keeps others away: where it stands and how wide it is. */
interface Taken {
    readonly at: Vector2
    readonly radius: number
}

/**
 * The ground of an arena, the plain square of nine meters or a shape: it tells where a monster, a hazard or
 * the
 * party may stand from what its fight wants of it, among the spots left, and keeps what it gave away.
 *
 * @remarks
 * It never draws a spot where a fight does not ask for one: a fight that wants a monster somewhere exact
 * gives the
 * position itself and only {@link Ground.keep}s it. The random numbers are those of the run, so the same seed
 * draws the same spots.
 */
export class Ground {


    constructor(
        /** The width of the arena, in meters. */
        public readonly width: number,

        /** The height of the arena, in meters. */
        public readonly height: number,

        /** Its shape, none for a plain rectangle. */
        public readonly shape: ArenaShape|null,

        /** What the spots are drawn with. */
        private readonly rng: Rng,
    ){}


    /** Take a spot as one the fight has chosen itself: others will keep away from it. */
    public keep(at: Vector2, radius: number): void {
        this.#taken.push({ at, radius })
    }

    /**
     * Where a monster stands, among the spots of the half of the arena the monsters start in, the closest to
     * what
     * its fight wishes: a rank, and a side from 0, the left, to 1, the right.
     *
     * @param radius - How wide its body is, in meters.
     */
    public monster(radius: number, rank: Rank = "middle", side = 0.5): Vector2 {
        const bottom = this.height * MONSTER_BAND
        const top = MARGIN
        const depth = Math.min(MAX_RANK_DEPTH, Math.max(1, (bottom - top - radius) * 0.6))
        const row = rank === "back" ? 0 : rank === "middle" ? 0.5 : 1
        const target = new Vector2(MARGIN + side * (this.width - 2 * MARGIN), top + row * depth)
        const widest = this.height / 2
        const at = this.#draw(radius, target, [0, bottom - radius], CHOICES)
            ?? this.#draw(radius, target, [0, widest - radius], CHOICES)
            ?? this.#anywhere(radius, target)
        this.keep(at, radius)
        return at
    }

    /**
     * Where each character of the party starts: rows along the bottom of the arena, a few characters a row,
     * the closest spots to the line they would stand in.
     */
    public party(count: number): Vector2[] {
        const stood: Vector2[] = []
        for(let index = 0; index < count; index++){
            const row = Math.floor(index / PARTY_ROW_SIZE)
            const inRow = Math.min(PARTY_ROW_SIZE, count - row * PARTY_ROW_SIZE)
            const rank = index % PARTY_ROW_SIZE
            const target = new Vector2(
                this.width / 2 + (rank - (inRow - 1) / 2) * PARTY_SPACING,
                this.height - MARGIN - UNIT_RADIUS - row * PARTY_ROW,
            )
            const band: [number, number] = [this.height * (1 - PARTY_BAND), this.height]
            const at = this.#draw(UNIT_RADIUS, target, band, CHOICES)
                ?? this.#anywhere(UNIT_RADIUS, target)
            this.keep(at, UNIT_RADIUS)
            stood.push(at)
        }
        return stood
    }

    /**
     * Where a hazard is laid, among the spots across the middle of the arena, the closest to what its fight
     * wishes: a side from 0, the left, to 1, the right, and a depth from 0, the monsters' side, to 1, the
     * party's.
     * Every body of it, with where it faces, lies on the floor and keeps from the units already there.
     */
    public hazard(
        type: HazardType, side: number, depth: number, direction: Vector2 = type.direction,
    ): Vector2 {
        const middle = this.height / 2
        const target = new Vector2(
            MARGIN + side * (this.width - 2 * MARGIN),
            middle - HAZARD_HALF_BAND + 2 * HAZARD_HALF_BAND * depth,
        )
        const bodies = type.bodies.map(each => ({
            offset: Vector2.relative(direction, each.forward ?? 0, each.side ?? 0),
            radius: each.body.tangible === false ? 0.2 : bodyRadius(each.body),
        }))
        const fits = (at: Vector2): boolean => {
            return bodies.every(({ offset, radius }) => this.#floor(at.plus(offset), radius))
        }
        const spare = (at: Vector2): boolean => bodies.every(({ offset, radius }) => {
            const spot = at.plus(offset)
            return this.#taken.every(each => spot.distance(each.at) >= radius + each.radius + HAZARD_GAP)
        })
        const found = this.#candidates([MARGIN, this.height - MARGIN], target)
            .filter(at => fits(at) && spare(at))
        const at = pickAmong(found, 2, this.rng) ?? this.nearestFloor(target, 0.5)
        for(const { offset, radius } of bodies) this.keep(at.plus(offset), radius)
        return at
    }

    /** The spot of the floor closest to a point, where a disc of a radius stands. */
    public nearestFloor(point: Vector2, radius: number): Vector2 {
        if(this.shape) return this.shape.nearest(point, radius)
        return new Vector2(
            Math.min(this.width - radius, Math.max(radius, point.x)),
            Math.min(this.height - radius, Math.max(radius, point.y)),
        )
    }


    /** What was given away or kept. */
    readonly #taken: Taken[] = []

    /** Does a disc of a radius lie on the floor? */
    #floor(at: Vector2, radius: number): boolean {
        if(this.shape) return this.shape.holds(at, radius)
        const { x, y } = at
        return x - radius >= 0 && x + radius <= this.width && y - radius >= 0 && y + radius <= this.height
    }

    /** The spots of the grid across a band of heights, the closest to a point first. */
    #candidates(band: readonly [number, number], target: Vector2): Vector2[] {
        const spots: Vector2[] = []
        for(let y = Math.ceil(band[0] / STEP) * STEP; y <= band[1]; y += STEP){
            for(let x = STEP; x < this.width; x += STEP) spots.push(new Vector2(x, y))
        }
        return spots.sort((one, other) => one.distance(target) - other.distance(target))
    }

    /** One of the best free spots of a band for a disc, none when there is none left. */
    #draw(radius: number, target: Vector2, band: readonly [number, number], choices: number): Vector2|null {
        const free = this.#candidates(band, target).filter(at => {
            const apart = this.#taken.every(each => at.distance(each.at) >= radius + each.radius + GAP)
            return apart && this.#floor(at, radius)
        })
        return pickAmong(free, choices, this.rng)
    }

    /** The floor closest to a point when the band holds no room, however crowded. */
    #anywhere(radius: number, target: Vector2): Vector2 {
        return this.nearestFloor(target, radius)
    }
}

/** How wide the body of a hazard is: the reach of its hitbox when it has one, as a factor of its size. */
function bodyRadius(body: { readonly size?: number, readonly hitbox?: { readonly reach: number } }): number {
    return (body.hitbox?.reach ?? UNIT_RADIUS) * (body.size ?? 1)
}

/** One of the first spots of a list drawn at random, none for none. */
function pickAmong(spots: readonly Vector2[], choices: number, rng: Rng): Vector2|null {
    if(spots.length === 0) return null
    return spots[rng.int(Math.min(choices, spots.length))]
}
