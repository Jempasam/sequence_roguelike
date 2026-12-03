/**
 * The names of the categories the list of words gives as numbers, which each page of such an object gives as
 * a name in its "Header" part: the two agree for every object of the source. The numbers outside it have
 * their own name below, or none.
 */
const CATEGORY_NAMES: Readonly<Record<number, string>> = {
    0: "Audio", 1: "Big", 2: "Bird", 3: "BuildingObjects", 4: "Clothes", 5: "Container", 6: "Creature",
    7: "Electronics", 8: "Entertainment", 9: "Environment", 10: "Fish", 11: "Food", 12: "Furniture",
    13: "Gameplay", 14: "Human", 15: "Insect", 16: "Mammal", 17: "Materials", 18: "Misc", 19: "Organic",
    20: "Plants", 21: "Reptile", 22: "Tool", 23: "Vehicle", 24: "Weapon", 5408: "Easteregg",
}

/** The name of a category, `#number` when the source gives none. */
export function categoryName(category: number): string {
    return CATEGORY_NAMES[category] ?? `#${category}`
}
