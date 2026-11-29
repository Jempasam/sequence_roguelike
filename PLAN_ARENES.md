# Plan : arènes étendues (Dungeon of the Mecard)

Chemins sous `core/src/games/mecard/` sauf mention contraire. `phys/` = `sim/battle/physics/`.

## Contexte

Une arène est aujourd'hui un rectangle `Arena(width, height)` (9x9 partout via `ARENA_SIZE`), tout tient à l'écran avec un `meter` entier, la physique C/WASM ne connaît que `Disk` et `Box`.
Objectif : arènes plus grandes, de forme libre (couloirs, villages), avec objets complexes et caméra, sans changer les combats 9x9.

### Décisions

- Pas de collision par tuile : les tuiles servent à dessiner l'arène (gabarit) et à en dériver un masque (rendu, départs, navigation).
- Arènes relativement petites (ordre de 15 à 25 m) : pas de sur-ingénierie de perf.
- Zoom par paliers entiers ; souris complète + clavier, pas de tactile.
- Portes : obstacles neutres, inciblables ; au pire on les retire.
- Souffles non bloqués par les murs.
- ShadowStep traverse les murs et reboucle si l'arrivée sort de l'arène.
- IA et cartes de marche : on n'y touche pas (l'exploration vers le milieu et la marche en ligne droite restent).
- Caméra montée avant les objets.

## Faits du code qui orientent le plan

1. `Arena(w, h)` accepte déjà n'importe quelle taille ; seul `ARENA_SIZE = 9` (`run/formation.ts`) est figé (`StandardFight.ts:44`, `run/arena.ts`, `duel/duelBattle.ts`). `BoardView.fit` traite largeur et hauteur séparément.
2. Les décors sont des unités et la vision en tient compte : `Battle.fog` vaut `true` par défaut, `opaque` bloque la vue (`blockersAmong`), `WALL` (Box 3x0,5), `PILLAR`, `TORII`, `EXPLOSIVE_BARREL` existent (`catalog/hazards.ts`), `designed()` pose des hazards.
3. Chaque `Physics.create` recopie tous les corps. `travel` appelle `move` à chaque foulée et `move` appelle `spot` (deux `create`) : le coût est foulées x unités. Un seul `cast` teste bien plusieurs pas sur un groupe.
4. `Battle.clone()` resérialise tout (`loadBattle(this.save())`), utilisé par `LookaheadAi` : chaque unité de décor alourdit chaque clone.
5. Les positions ne sont écrites qu'à peu d'endroits (`relocate.ts`, `turn.ts`, `push/shown.ts` pour les aperçus).
6. Plafonds du moteur : `MAX_BODIES 1024` par groupe ; pathfinding `MAX_CELLS 16384` (~32 m de côté, lève au-delà) ; murs d'arène = `width/height` en dur dans le C et ~25 sites TS.
7. Les formes sont écrites en double, bit à bit (`Box.ts` et `shapes.h`) ; `sight.h` suppose des formes convexes.

## Visual d'arène

L'arène renvoie un `Visual`, interprété comme celui d'un coup : clé relative à `raw_assets/mecard/arena/`, JSON à côté de l'image, repli procédural, l'image s'adapte à l'arène. Le sim ne connaît aucun fichier (clé libre, existence vérifiée en test) ; l'UI résout `mecard/arena/<clé>.png`.

Schéma de la texture (illustration de sa lecture, pas un format stocké) :

```
##########
##########
##MMMMMM##
##MMMMMM##
##MM##MM##
##MM##MM##
##MMMMMM##
##MMMMMM##
##########
##########
```

`M` = intérieur (sol jouable), `#` = extérieur (murs, décor autour). Le trou intérieur représente les coins rentrants : la texture porte ainsi les deux types d'angles (sortants par le contour, rentrants par le trou).

- JSON à côté de l'image, validé avec messages explicites comme `fx/*.json` : proportion intérieur/anneau, mode d'adaptation, `anchor`, teinte par `coloration`.
- Déformation, version très simple d'abord : l'image est étirée sur la boîte englobante plus la marge, le masque découpe. L'algorithme sera repris plus tard ; l'étirement du pixel art est accepté tel quel.
- Un seul Visual pour toutes les arènes au début, pas de contenu par archétype avant d'avoir jugé le rendu.
- Alignement : le masque est la référence unique des murs et des hitbox, l'image se cale dessus, jamais l'inverse. Vérification à l'oeil dans le jeu.
- Sans image : sol, murs et vide dessinés depuis le masque, jamais invisible. Les 9x9 existants gardent leur rendu actuel.
- Doc à créer avec l'implémentation : `raw_assets/mecard/arena/ARENA.md`, liée depuis `CLAUDE.md`, sur le modèle de `fx/FX.md`.

## Corrections de revue

- Murs = unités : indestructibles, immobiles, équipe neutre, exclus de la victoire, du ciblage, de l'IA et des coeurs. Porte : inciblable mais détruite par les dégâts de zone.
- IA qui explore vers le milieu : le milieu de la boîte peut être un mur ou un trou ; à vérifier dès l'étape 0 sur un L et un couloir.
- Le vide dans la boîte est toujours entouré de murs ; lister les sites qui lisent `width/height` (~25) et ceux à rendre sensibles au masque (`relocate`, `summon`, `ShadowStep`, `leap`, poussées).
- Étape 0 : seuil chiffré (clone ou round au-delà de X fois le coût 9x9) qui déclenche l'Option 1.
- Sauvegarde et réseau : la sauvegarde porte la clé de l'arène, le masque en est dérivé.

## Comparaison des approches

- **Option 0 (retenue d'abord) : sans moteur nouveau.** Rectangle englobant + unités `WALL`/`Box` posées par un compilateur de gabarit (ASCII ou formes, murs fusionnés en rectangles) ; masque de sol dérivé. Rien à toucher dans le C, la vision, la sauvegarde. Coûts : une `Unit` par rectangle (poids de clone, plafond 1024 corps), `Arena.inside` rectangulaire donc `ShadowStep`, `relocate` et `summon` consultent le masque. À mesurer.
- **Option 1 (si la mesure l'exige) :** colliders statiques possédés par l'arène + `Physics.world([...groupes])`, une collection C d'adresses de groupes que toutes les requêtes parcourent sans copie ; arène identifiée par clé en sauvegarde. Chantier C invasif (corps repérés par (groupe, index)).
- **Option 2 (écartée) :** primitif grille/tuile dans le C : escaliers de normales, non convexe donc décomposition obligatoire pour la vision, double implémentation bit à bit, sauvegarde lourde.
- **Hitbox composée** (`Compound` : parties convexes en repère local, tourne avec l'unité) : seulement quand un objet en a besoin ; en C, corps convexes liés, sans toucher `shapes.h`/`sight.h`.

## Game design

Forces
- Brouillard et `opaque` existent : murs et angles créent des décisions (rompre la ligne de vue, flanquer, embuscade) sans règle nouvelle.
- Couloirs : poussées et chocs (`violent.ts` blesse les deux corps), barils près des murs.
- Une porte inciblable détruite par souffle ou choc crée un enjeu de placement.

Risques
- Impasses et combats plus longs : garder des lignes de vue et des chemins courts.
- Caméra et information cachée : le suivi automatique ne suit que les unités vues par l'équipe affichée.
- Lisibilité à l'échelle : à 20 m le `meter` tombe (`MIN_METER` 6) ; la caméra ne s'active que si l'arène ne tient pas lisiblement, sinon rendu identique.
- Cartes réglées pour 9x9 : passe de `sim` sur chaque arène.
- Contenu : chaque arène coûte du dessin ; trois archétypes d'abord (cour avec murs, couloir avec salle, bâtiment avec porte) pour juger le gameplay.

## Étapes

0. **Mesure et prototype jouable, sans moteur.** `npm run cli -- sim` avec une arène rectangulaire plus grande et des `WALL` posés à la main ; chiffrer clone, round, `pathTo`. Décide de l'Option 1.
1. **Taille d'arène par combat.** `FightType.arena?` lu par `StandardFight`, `run/arena.ts`, `duelBattle` ; `formation.ts` relatif à l'arène ; pathfinding : grille tirée de la boîte englobante, cellule agrandie au-delà de `MAX_CELLS` (jamais d'exception). 9x9 identiques.
2. **Arène libre (Option 0).** `sim/arena/` : compilateur gabarit ASCII et/ou formes vers rectangles `Box` fusionnés posés comme décor, masque de sol, composantes connexes, points de départ ; `Arena` garde la boîte englobante et expose le masque (`inside/clamped` pour `relocate`, `summon`, `ShadowStep`) ; ShadowStep traverse et reboucle. Décor sans sprite géré par le rendu.
3. **Rendu de l'arène.** `Visual` d'arène (section dédiée) étiré sur la boîte englobante plus la marge et découpé par le masque ; sol, murs et vide procéduraux par défaut ; fond custom optionnel (`raw_assets/mecard/parallax/METHOD.md`).
4. **Caméra (a : caméra, zoom, déplacement ; b : suivi et indicateurs de bord).** `BoardCamera` appliquée dans `BoardView.fit`, inactive si l'arène tient lisiblement ; palier de zoom entier ; suivi de l'unité active vue par l'équipe via `onSelect` (à côté de `hud.follow`), jamais au simple survol, suspendu par tout geste manuel ; molette = zoom autour du pointeur, glisser = déplacer (seuil vs clic), flèches/ZQSD = scroll, +/- zoom, touche recentrer / bascule suivi ; indicateurs de bord pour unités hors champ ; masquage et clip des widgets (`ArenaHearts`, `StatusList`, particules, ambiance) ; `Fog` limité à la zone visible ; contours de hitbox en cache. Prototype dans `AnimationBenchScreen`.
5. **Objets.** Porte cassable (Box, opaque, coeurs, inciblable), barils posés ; hitbox composée seulement si besoin.
6. **Option 1, uniquement si l'étape 0 l'exige** : `Physics.world` et colliders statiques d'arène.
7. **Contenu et équilibrage.** Trois archétypes ; `sim` ; ajustements de cartes.

## Fichiers principaux

`sim/battle/Arena.ts`, `Battle.ts`, `pathfinding.ts`, `hazard/`, `catalog/hazards.ts`, `fight/{FightType,StandardFight}.ts`, `run/{formation,arena}.ts`, `duel/duelBattle.ts`, `mecanic/{relocation,summon,leap}`, `card/subs/movement/ShadowStep.ts`, `floor/fights/designed.ts`, nouveau `sim/arena/`, `ui/battle/{BoardView,ArenaView,BattleScreen,Fog}.ts`, `ui/hud/ArenaHearts.ts`, `ui/look/AnimationBenchScreen.ts`. Étape 6 seulement : `phys/*.h`, `engine.c`, `Physics.ts`, `save/battleSave.ts`.

## Vérification

- `npm run test:changed` à chaque étape, `npm test` à la fin, tests dans `test/src/` aux mêmes chemins ; pas de test sensible au seed (boucler jusqu'à l'état final avec grand plafond, vérifier des invariants).
- Non-régression : combats 9x9 rejoués identiques.
- Nouveaux tests : compilation gabarit vers rectangles + masque (trous, plusieurs régions) ; `relocate`/`summon`/`ShadowStep` sur forme libre ; pathfinding sur grande arène sans exception ; porte détruite libère vision et chemin ; chaîne de barils ; `BoardCamera` (`unitAt` sous caméra, 9x9 inchangé, suivi sans révéler l'invisible).
- Perf : banc de l'étape 0 comparé après chaque étape.
- UI : lancer le jeu et vérifier à l'oeil caméra, suivi, hints, fonds (les tests ne voient pas le visuel ; serveurs Vite parfois périmés) ; `debug anim` pour le banc.
