import type { DecorPose, DecorStyle, LandmarkStyle, ReliefStyle, ZoneStyle } from "./arenaStyles"

type Sizes = readonly [number, number]

function decor(image: string, density: number, pose: DecorPose, margin: number, sizes: Sizes): DecorStyle {
    return { image: `relief/decor/${image}`, density, pose, margin, sizes }
}

/** A decoration lying on its zone. */
function flat(image: string, density: number, margin = 0.3, sizes: Sizes = [0.8, 1.2]): DecorStyle {
    return decor(image, density, "flat", margin, sizes)
}

/** A decoration standing on its zone. */
function stand(image: string, density: number, margin: number, sizes: Sizes = [0.9, 1.1]): DecorStyle {
    return decor(image, density, "stand", margin, sizes)
}

/** A landmark, the picture of its foot named beside it. */
function landmark(image: string, radius: number, foot: string|null = null, most = 1): LandmarkStyle {
    const key = (name: string): string => `relief/landmark/${name}`
    return { image: key(image), foot: foot === null ? null : key(foot), radius, most }
}

/** What sets the relief of a theme apart. */
interface Relief {
    /** How high what lies around stands over the floor, and what stands in its holes, in meters. */
    readonly outsideHeight: number
    readonly holeHeight: number

    readonly floor: readonly DecorStyle[]
    readonly outside: readonly DecorStyle[]
    readonly hole: readonly DecorStyle[]

    /** The landmarks around it and in its holes, none by default. */
    readonly outsideLandmarks?: readonly LandmarkStyle[]
    readonly holeLandmarks?: readonly LandmarkStyle[]
}

/** The relief of a theme of `scripts/arenaArt/relief.mjs`, from its tiles. */
function relief(theme: string, {
    outsideHeight, holeHeight, floor, outside, hole, outsideLandmarks = [], holeLandmarks = [],
}: Relief): ReliefStyle {
    const tile = (name: string): string => `relief/${theme}/${name}`
    const zone = (
        top: string, side: string, height: number, decors: readonly DecorStyle[],
        landmarks: readonly LandmarkStyle[] = [],
    ): ZoneStyle => {
        return { top: tile(top), side: tile(side), rim: tile("bord"), height, decors, landmarks }
    }
    return {
        kind: "relief",
        floor: zone("sol", "flanc", 0, floor),
        outside: zone("dehors", "flanc", outsideHeight, outside, outsideLandmarks),
        hole: zone("bloc", "flanc-bloc", holeHeight, hole, holeLandmarks),
    }
}

/** The landmarks several zones or themes share. */
const ROWBOAT = landmark("chaloupe", 1, "ecume-petite")
const SKULL = landmark("crane-colossal", 0.9, "braises")
const CRYSTAL = landmark("cristal-geant", 0.6, "lueur-bleue")

/** The relief of every theme: walls high indoors, water, lava and void below. */
export const RELIEFS: Readonly<Record<string, ReliefStyle>> = {
    // THE HARBOR //
    navire: relief("navire", {
        outsideHeight: -0.7, holeHeight: 0.7,
        floor: [flat("cordage", 0.03, 0.4), flat("tache", 0.05), flat("clous", 0.05, 0.2)],
        outside: [
            stand("recif", 0.015, 1.2, [0.8, 1.4]), stand("mouette", 0.006, 1.5),
            flat("ecume", 0.08, 0.2, [0.7, 1.3]), flat("epave", 0.012, 0.8),
        ],
        hole: [
            stand("tonneau", 0.25, 0.2), stand("caissette", 0.2, 0.2, [0.8, 1.1]), stand("lanterne", 0.08, 0.2),
            flat("cordage", 0.1, 0.25, [0.7, 0.9]),
        ],
        outsideLandmarks: [ROWBOAT],
        holeLandmarks: [landmark("mat", 0.35, "ombre-fine", 2)],
    }),
    cale: relief("cale", {
        outsideHeight: 1.2, holeHeight: 0.8,
        floor: [flat("paille", 0.05), flat("tache", 0.04)],
        outside: [stand("poutre", 0.03, 0.8), stand("tonneau", 0.04, 0.8), stand("lanterne", 0.015, 0.8)],
        hole: [stand("tonneau", 0.3, 0.2, [0.7, 0.9]), stand("chope", 0.08, 0.2, [0.7, 0.9])],
    }),
    taverne: relief("taverne", {
        outsideHeight: 1.2, holeHeight: 0.7,
        floor: [flat("paille", 0.04), flat("tache", 0.07)],
        outside: [stand("tonneau", 0.035, 0.8), stand("lanterne", 0.03, 0.8), stand("poutre", 0.015, 0.8)],
        hole: [stand("chope", 0.45, 0.15, [0.7, 0.9]), stand("lanterne", 0.08, 0.2, [0.7, 0.8])],
        outsideLandmarks: [landmark("foudre", 1.25, "ombre")],
    }),
    quai: relief("quai", {
        outsideHeight: -0.7, holeHeight: 0.7,
        floor: [flat("cordage", 0.03, 0.4), flat("flaque", 0.03, 0.5)],
        outside: [
            stand("mouette", 0.012, 1.2), stand("roseau", 0.02, 0.6), flat("epave", 0.012, 0.8),
            flat("ecume", 0.05, 0.2),
        ],
        hole: [stand("caissette", 0.25, 0.2, [0.8, 1]), stand("tonneau", 0.2, 0.2, [0.7, 0.9])],
        outsideLandmarks: [landmark("voilier", 1.75, "ecume"), ROWBOAT],
    }),
    // THE CAVES AND THE ICE //
    lac: relief("lac", {
        outsideHeight: -0.5, holeHeight: 0.9,
        floor: [flat("cailloux", 0.06), flat("flaque", 0.03, 0.5)],
        outside: [
            stand("roseau", 0.04, 0.5, [0.8, 1.3]), stand("rocher", 0.02, 1, [0.8, 1.4]),
            flat("ecume", 0.025, 0.2),
        ],
        hole: [stand("rocher", 0.3, 0.3, [0.6, 0.9]), flat("mousse", 0.1)],
    }),
    banquise: relief("banquise", {
        outsideHeight: -0.4, holeHeight: 0.8,
        floor: [flat("felure", 0.08), flat("flaque", 0.02, 0.5)],
        outside: [
            stand("glacon", 0.035, 0.8, [0.6, 1.4]), stand("mouette", 0.005, 1.5), flat("ecume", 0.03, 0.2),
        ],
        hole: [stand("glacon", 0.35, 0.3, [0.6, 0.9])],
        outsideLandmarks: [landmark("navire-glaces", 1.75, "felures")],
    }),
    grotte: relief("grotte", {
        outsideHeight: 1.4, holeHeight: 1,
        floor: [flat("cailloux", 0.09)],
        outside: [stand("stalagmite", 0.07, 0.7, [0.7, 1.3]), stand("cristal", 0.015, 0.8)],
        hole: [stand("gravats", 0.25, 0.25, [0.6, 0.9]), stand("cristal", 0.12, 0.25, [0.6, 0.9])],
        outsideLandmarks: [CRYSTAL],
        holeLandmarks: [CRYSTAL],
    }),
    galerie: relief("galerie", {
        outsideHeight: 1.4, holeHeight: 0.8,
        floor: [flat("cailloux", 0.06), flat("traverse", 0.03, 0.5, [0.9, 1])],
        outside: [stand("etai", 0.02, 1), stand("stalagmite", 0.035, 0.7), stand("cristal", 0.012, 0.8)],
        hole: [stand("gravats", 0.3, 0.25, [0.6, 0.9]), stand("cristal", 0.07, 0.25, [0.6, 0.8])],
        outsideLandmarks: [landmark("wagonnet", 1, "ombre-ronde")],
    }),
    // THE CASTLE AND THE GRAVEYARD //
    donjon: relief("donjon", {
        outsideHeight: 1.3, holeHeight: 1.1,
        floor: [flat("os", 0.02), flat("mousse", 0.035)],
        outside: [stand("colonne", 0.025, 0.9), stand("torche", 0.03, 0.7)],
        hole: [stand("gravats", 0.2, 0.25, [0.6, 0.8]), stand("urne", 0.15, 0.25, [0.6, 0.8])],
    }),
    caveau: relief("caveau", {
        outsideHeight: 1.3, holeHeight: 0.6,
        floor: [flat("os", 0.04), flat("mousse", 0.015)],
        outside: [stand("colonne", 0.025, 0.9), stand("torche", 0.025, 0.7)],
        hole: [stand("urne", 0.18, 0.25, [0.6, 0.8]), stand("gravats", 0.1, 0.25, [0.5, 0.7])],
    }),
    rempart: relief("rempart", {
        outsideHeight: -2.5, holeHeight: 1,
        floor: [flat("mousse", 0.025), flat("os", 0.008), flat("cailloux", 0.02)],
        outside: [
            flat("nuage", 0.03, 1.4, [1, 1.7]), flat("nuage-petit", 0.035, 0.8, [0.8, 1.5]),
            flat("lueur", 0.012, 0.8, [0.6, 1.1]), flat("chauve-souris", 0.006, 1, [0.8, 1.2]),
        ],
        hole: [stand("gravats", 0.18, 0.25, [0.6, 0.8]), stand("torche", 0.12, 0.2, [0.7, 0.9])],
        outsideLandmarks: [landmark("tour-guet", 1.25, null, 2)],
    }),
    cimetiere: relief("cimetiere", {
        outsideHeight: 0.3, holeHeight: 0.5,
        floor: [flat("feuilles", 0.07), flat("terre", 0.03, 0.5)],
        outside: [
            stand("arbre-mort", 0.025, 1, [0.9, 1.4]), stand("croix", 0.06, 0.7), flat("feuilles", 0.04),
        ],
        hole: [stand("tombe", 0.55, 0.25, [0.7, 1]), stand("croix", 0.2, 0.25, [0.6, 0.9])],
        outsideLandmarks: [landmark("mausolee", 1.4, "ombre")],
    }),
    // HELL AND THE VOLCANO //
    enfer: relief("enfer", {
        outsideHeight: -0.6, holeHeight: 0.9,
        floor: [flat("cendres", 0.06), flat("fissure", 0.025, 0.5)],
        outside: [stand("pointe-rouge", 0.03, 0.8, [0.8, 1.5]), flat("braise", 0.05, 0.3)],
        hole: [stand("roc-rouge", 0.25, 0.3, [0.6, 0.9]), flat("braise", 0.15, 0.25)],
        outsideLandmarks: [SKULL],
        holeLandmarks: [SKULL],
    }),
    basalte: relief("basalte", {
        outsideHeight: -0.6, holeHeight: 0.9,
        floor: [flat("cendres", 0.07), flat("fissure", 0.02, 0.5)],
        outside: [stand("pointe", 0.03, 0.8, [0.8, 1.5]), flat("braise", 0.035, 0.3)],
        hole: [stand("rocher", 0.2, 0.3, [0.5, 0.8]), stand("pointe", 0.1, 0.25, [0.6, 0.8])],
        outsideLandmarks: [landmark("volcan", 2, "lueur-lave")],
    }),
    // THE SWAMP AND THE WOODS //
    marais: relief("marais", {
        outsideHeight: -0.3, holeHeight: 0.6,
        floor: [flat("touffe", 0.08, 0.3), flat("feuilles", 0.025)],
        outside: [
            stand("roseau", 0.07, 0.4, [0.8, 1.3]), stand("arbre", 0.012, 1.4), stand("arbre-mort", 0.01, 1.4),
        ],
        hole: [stand("buisson", 0.25, 0.25, [0.6, 0.8]), stand("souche", 0.2, 0.25, [0.6, 0.9])],
        outsideLandmarks: [landmark("cabane-pilotis", 1.5, "rides")],
        holeLandmarks: [landmark("hutte-sorciere", 0.9, "ombre-ronde")],
    }),
    "sous-bois": relief("sous-bois", {
        outsideHeight: 0.5, holeHeight: 1,
        floor: [flat("touffe", 0.08, 0.3), flat("feuilles", 0.05)],
        outside: [stand("arbre", 0.12, 1.1, [0.9, 1.5]), stand("buisson", 0.15, 0.5, [0.7, 1.1])],
        hole: [stand("buisson", 0.35, 0.2, [0.5, 0.8]), stand("souche", 0.12, 0.25, [0.6, 0.8])],
    }),
    // THE DOJO AND THE FACTORY //
    tatami: relief("tatami", {
        outsideHeight: 1.2, holeHeight: 0.6,
        floor: [flat("petales", 0.03)],
        outside: [stand("bambou", 0.03, 0.8, [0.9, 1.2]), stand("toro", 0.025, 0.8)],
        hole: [stand("bonsai", 0.25, 0.25, [0.7, 0.9])],
    }),
    jardin: relief("jardin", {
        outsideHeight: 0.3, holeHeight: 0.8,
        floor: [flat("petales", 0.05), flat("rateau", 0.05, 0.5, [0.9, 1.1])],
        outside: [stand("bambou", 0.09, 0.8, [0.9, 1.3]), stand("toro", 0.012, 0.9), flat("touffe", 0.05)],
        hole: [stand("rocher", 0.2, 0.3, [0.5, 0.8]), stand("bonsai", 0.18, 0.25, [0.7, 0.9])],
        outsideLandmarks: [landmark("torii", 1.5, "petales")],
    }),
    tole: relief("tole", {
        outsideHeight: -1.2, holeHeight: 0.9,
        floor: [flat("vis", 0.05, 0.2), flat("huile", 0.03, 0.5)],
        outside: [stand("tuyau", 0.035, 0.9, [0.9, 1.3]), stand("cheminee", 0.02, 0.9, [1, 1.5])],
        hole: [stand("machine", 0.35, 0.3, [0.6, 0.9])],
        outsideLandmarks: [landmark("engrenage", 1.5)],
    }),
}
