import type { ObjectKind } from "./ObjectKind"

/** A tree: dense in the forest, rare on the meadows. */
export const TREE: ObjectKind = {
    id: "tree", index: 1,
    chance: { forest: 1, meadow: 0.06, hills: 0.12 },
    attempts: 260, spacing: 4.2, maxSlope: 0.7,
    minScale: 0.8, maxScale: 1.5,
    radius: 0.35, height: 6, interactive: false,
}

/** A rock, anywhere there is land, more of them where the ground is bare. */
export const ROCK: ObjectKind = {
    id: "rock", index: 2,
    chance: { meadow: 0.12, forest: 0.1, desert: 0.2, rock: 0.5, beach: 0.05, hills: 0.25 },
    attempts: 50, spacing: 3, maxSlope: 1.2,
    minScale: 0.6, maxScale: 1.8,
    radius: 0.9, height: 1.2, interactive: false,
}

/** A cactus of the desert. */
export const CACTUS: ObjectKind = {
    id: "cactus", index: 3,
    chance: { desert: 0.25 },
    attempts: 60, spacing: 5, maxSlope: 0.5,
    minScale: 0.7, maxScale: 1.3,
    radius: 0.35, height: 2.2, interactive: false,
}

/** A chest left in the wild, to open. */
export const CHEST: ObjectKind = {
    id: "chest", index: 4,
    chance: { meadow: 0.12, forest: 0.12, desert: 0.12, beach: 0.1, hills: 0.1 },
    attempts: 3, spacing: 30, maxSlope: 0.4,
    minScale: 1, maxScale: 1,
    radius: 0.5, height: 0.8, interactive: true,
}

/** A camp fire, to light. */
export const CAMPFIRE: ObjectKind = {
    id: "campfire", index: 5,
    chance: { meadow: 0.12, forest: 0.1, beach: 0.1 },
    attempts: 3, spacing: 30, maxSlope: 0.4,
    minScale: 1, maxScale: 1,
    radius: 0.4, height: 0.5, interactive: true,
}

/** Every kind of object, in the order they are placed: what is placed first keeps its spot. */
export const OBJECT_KINDS: readonly ObjectKind[] = [CHEST, CAMPFIRE, TREE, ROCK, CACTUS]
